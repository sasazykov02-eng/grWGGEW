import React, { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import { Skill } from '../types';
import { motion } from 'framer-motion';
import { Sparkles, Sword, Wind, Brain, Shield, Zap, Star, Heart, Activity } from 'lucide-react';

interface SkillTreeProps {
  skills: Skill[];
  onSkillClick: (skill: Skill) => void;
}

const ICON_MAP: Record<string, any> = {
  Sword, Shield, Brain, Sparkles, Wind, Zap, Star, Heart, Activity
};

const RANK_COLORS: Record<string, string> = {
  E: '#94a3b8',
  D: '#64748b',
  C: '#22c55e',
  B: '#3b82f6',
  A: '#a855f7',
  S: '#f59e0b',
  SS: '#ef4444',
  SSS: '#3b82f6',
};

export default function SkillTree({ skills, onSkillClick }: SkillTreeProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!svgRef.current || !containerRef.current || skills.length === 0) return;

    // Clear previous SVG content
    d3.select(svgRef.current).selectAll("*").remove();

    const width = containerRef.current.clientWidth;
    const height = 600;
    const margin = { top: 40, right: 40, bottom: 40, left: 40 };

    const svg = d3.select(svgRef.current)
      .attr("width", width)
      .attr("height", height)
      .append("g")
      .attr("transform", `translate(${margin.left},${margin.top})`);

    // Create a zoom behavior
    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.1, 3])
      .on("zoom", (event) => {
        svg.attr("transform", event.transform);
      });

    d3.select(svgRef.current).call(zoom);

    // Prepare data structure for D3 (support multiple roots)
    const roots = skills.filter(s => !s.parentId);
    const data = roots.map(root => {
        const buildTree = (skill: Skill): any => {
            const children = skills.filter(s => s.parentId === skill.id).map(buildTree);
            return { ...skill, children };
        };
        return buildTree(root);
    });

    // Create a virtual root to connect multiple actual roots
    const virtualRootData = {
        id: "virtual-root",
        name: "",
        children: data
    };

    const treeLayout = d3.tree().size([width - margin.left - margin.right, height - margin.top - margin.bottom]);
    const d3Root = d3.hierarchy(virtualRootData);
    treeLayout(d3Root);

    // Draw links
    svg.selectAll(".link")
      .data(d3Root.links().filter(d => d.source.data.id !== "virtual-root"))
      .enter()
      .append("path")
      .attr("class", "link")
      .attr("d", d3.linkVertical()
        .x((d: any) => d.x)
        .y((d: any) => d.y) as any)
      .attr("fill", "none")
      .attr("stroke", "rgba(59, 130, 246, 0.25)")
      .attr("stroke-width", 2)
      .attr("stroke-dasharray", "4,4")
      .style("opacity", 0.8);

    // Draw nodes
    const nodes = svg.selectAll(".node")
      .data(d3Root.descendants().filter(d => d.data.id !== "virtual-root"))
      .enter()
      .append("g")
      .attr("class", "node")
      .attr("transform", (d: any) => `translate(${d.x},${d.y})`)
      .on("click", (event, d: any) => onSkillClick(d.data));

    // Skill card background
    nodes.append("rect")
      .attr("x", -50)
      .attr("y", -25)
      .attr("width", 100)
      .attr("height", 50)
      .attr("rx", 6)
      .attr("fill", "#161D2E")
      .attr("stroke", (d: any) => RANK_COLORS[d.data.rank] || "rgba(255,255,255,0.08)")
      .attr("stroke-width", 1.5)
      .attr("class", "cursor-pointer hover:brightness-125 transition-all");

    // Rank indicator
    nodes.append("circle")
      .attr("cx", 40)
      .attr("cy", -15)
      .attr("r", 10)
      .attr("fill", (d: any) => RANK_COLORS[d.data.rank]);

    nodes.append("text")
      .attr("x", 40)
      .attr("y", -12)
      .attr("text-anchor", "middle")
      .attr("fill", "#0F1623")
      .style("font-size", "8px")
      .style("font-weight", "black")
      .text((d: any) => d.data.rank);

    // Skill Name
    nodes.append("text")
      .attr("y", 5)
      .attr("text-anchor", "middle")
      .attr("fill", "#f8fafc")
      .style("font-size", "10px")
      .style("font-weight", "bold")
      .style("text-transform", "uppercase")
      .text((d: any) => d.data.name.length > 12 ? d.data.name.substring(0, 10) + ".." : d.data.name);

    // Level
    nodes.append("text")
      .attr("y", 18)
      .attr("text-anchor", "middle")
      .attr("fill", "#94a3b8")
      .style("font-size", "8px")
      .style("font-weight", "bold")
      .text((d: any) => `LVL ${d.data.level}`);

  }, [skills, onSkillClick]);

  return (
    <div ref={containerRef} className="w-full bg-[#161D2E] border border-white/[0.08] rounded-xl overflow-hidden relative" style={{ height: '600px' }}>
      <div className="absolute top-4 left-4 z-10 flex flex-col gap-1">
        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-[0.2em] font-mono">ДРЕВО НАВЫКОВ</span>
        <span className="text-[8px] font-mono text-slate-500">DRAG TO PAN • SCROLL TO ZOOM</span>
      </div>
      <svg ref={svgRef} className="w-full h-full" />
    </div>
  );
}
