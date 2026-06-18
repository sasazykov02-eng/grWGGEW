export interface Skill {
  id: string;
  name: string;
  description?: string;
  rank: 'E' | 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';
  level: number;
  xp: number;
  color: string;
  icon: string;
  imageUrl?: string;
  parentId?: string;
  requirements?: {
    skillId: string;
    level: number;
  }[];
}

export interface SubTask {
  id: string;
  title: string;
  completed: boolean;
}

export interface Quest {
  id: string;
  title: string;
  description: string;
  difficulty: 'E' | 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';
  type: 'periodic' | 'one-time' | 'composite';
  periodicity?: 'daily' | 'weekly' | 'custom';
  periodicityDays?: number[]; // 0-6 (Sunday-Saturday)
  lastResetDate?: string; // ISO string of the last day it was reset
  rewardXp: number;
  rewardGold: number;
  skillIds: string[];
  subtasks?: SubTask[];
  completed: boolean;
  failed?: boolean;
  streak?: number;
  streakLastUpdate?: string;
  dueDate?: string;
  createdAt: string;
  imageUrl?: string;
  proofPhotos?: string[];
  isMain?: boolean;
}

export interface SuddenQuest {
  id: string;
  title: string;
  description: string;
  durationSeconds: number;
  rewardXp: number;
  rewardGold: number;
  startTime: number;
  remainingSeconds: number;
  isActive: boolean;
}

export interface UserStats {
  name: string;
  level: number;
  xp: number;
  maxXp: number;
  gold: number;
  health: number;
  maxHealth: number;
  rank: string;
  profession: string;
  professionTier: number;
  status: string;
  avatarUrl?: string;
}

export interface DungeonSession {
  isActive: boolean;
  startTime: number;
  durationMinutes: number;
  remainingSeconds: number;
  questId?: string;
  bossName: string;
  difficulty: 'E' | 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';
}

export interface SystemMessage {
  id: string;
  type: 'CRITICAL' | 'WARNING' | 'INFO' | 'ACHIEVEMENT' | 'SECRET';
  content: string;
  timestamp: number;
  read: boolean;
}
