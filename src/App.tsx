import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Sword, Shield, Brain, Sparkles, Wind, 
  ChevronRight, Plus, Trophy, 
  User, ListTodo, CircleCheck, Coins, ShoppingBag,
  Clock, Flame, Trash2, X, Zap, 
  Bookmark, Table2, Heart, Activity, 
  Info, Settings, Map as MapIcon, 
  Castle, Star, Calendar, Layers, CheckCircle2,
  Filter, ArrowUpDown, MoreVertical, Edit3, Image as ImageIcon,
  RotateCcw
} from 'lucide-react';
import { useRPG } from './hooks/useRPG';
import { RANK_ORDER, XP_PER_DIFFICULTY, GOLD_PER_DIFFICULTY, HEALTH_PENALTY_PER_DIFFICULTY } from './constants';
import { Quest, Skill } from './types';
import { generateQuestDescription, generateSkillDescription, generateQuestOutcome, generateDailyTip, generateQuestImage, continueSystemChat } from './services/geminiService';
import SkillTree from './components/SkillTree';
import { showNotification, playNotificationSound, requestNotificationPermission } from './services/notificationService';

const ICON_MAP: Record<string, any> = {
  Sword, Shield, Brain, Sparkles, Wind, Zap, ListTodo, Heart, Activity, Star
};

const RANK_COLORS: Record<string, string> = {
  E: 'bg-[#6B6580]',
  D: 'bg-[#4A7C59]',
  C: 'bg-[#4A6FA5]',
  B: 'bg-[#8B7FD4]',
  A: 'bg-[#C9A84C]',
  S: 'bg-[#FF6B35]',
  SS: 'bg-[#FF2020]',
  SSS: 'bg-[#8B7FD4]',
};

const RANK_TEXT: Record<string, string> = {
  E: 'text-[#6B6580]',
  D: 'text-[#4A7C59]',
  C: 'text-[#4A6FA5]',
  B: 'text-[#8B7FD4]',
  A: 'text-[#C9A84C]',
  S: 'text-[#FF6B35]',
  SS: 'text-[#FF2020]',
  SSS: 'text-[#8B7FD4]',
};

const VOID_RANK_COLORS: Record<string, string> = {
  E: '#6B6580',
  D: '#4A7C59',
  C: '#4A6FA5',
  B: '#8B7FD4',
  A: '#C9A84C',
  S: '#FF6B35',
  SS: '#FF2020',
};

const WEEKDAYS = [
  { id: 1, label: 'ПН' },
  { id: 2, label: 'ВТ' },
  { id: 3, label: 'СР' },
  { id: 4, label: 'ЧТ' },
  { id: 5, label: 'ПТ' },
  { id: 6, label: 'СБ' },
  { id: 0, label: 'ВС' },
];

export default function App() {
  const { 
    stats, skills, quests, dungeon, suddenQuest, systemMessages,
    addQuest, completeQuest, failQuest, toggleSubTask, deleteQuest, updateQuest,
    updateStats, addSkill, deleteSkill, updateSkill, addQuestPhoto, removeQuestPhoto, startDungeon, cancelDungeon, completeDungeon,
    completeSuddenQuest, failSuddenQuest, clearSystemMessage, addSystemMessage, setTriggerSuddenQuest
  } = useRPG();

  const isInDangerMode = stats.health < 30;

  const fileInputRef = useRef<HTMLInputElement>(null);

  // 1. All hooks at the very top
  const [activeTab, setActiveTab] = useState<'quests' | 'status' | 'skills'>('quests');
  const [showCompleted, setShowCompleted] = useState(false);
  const [isAiLoading, setIsAiLoading] = useState(false);
  
  const [isAddQuestOpen, setIsAddQuestOpen] = useState(false);
  const [isEditingQuest, setIsEditingQuest] = useState(false);
  const [editingQuestId, setEditingQuestId] = useState<string | null>(null);
  
  const [isAddSkillOpen, setIsAddSkillOpen] = useState(false);
  const [isEditingSkill, setIsEditingSkill] = useState(false);
  const [editingSkillId, setEditingSkillId] = useState<string | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [selectedQuest, setSelectedQuest] = useState<Quest | null>(null);
  const [isEditingDesc, setIsEditingDesc] = useState(false);
  const [editedDescStr, setEditedDescStr] = useState('');
  const [isEditingSkillDesc, setIsEditingSkillDesc] = useState(false);
  const [editedSkillDescStr, setEditedSkillDescStr] = useState('');
  const [selectedSkill, setSelectedSkill] = useState<Skill | null>(null);
  const [isJobChangeOpen, setIsJobChangeOpen] = useState(false);
  const [isTreeView, setIsTreeView] = useState(false);
  const [onizukaMessage, setOnizukaMessage] = useState<string | null>(null);
  const [isDungeonEntryOpen, setIsDungeonEntryOpen] = useState(false);
  const [dungeonDuration, setDungeonDuration] = useState(25);
  const [isSystemChatOpen, setIsSystemChatOpen] = useState(false);
  const [systemChatInput, setSystemChatInput] = useState('');
  const [systemChatHistory, setSystemChatHistory] = useState<{role: 'user' | 'model', content: string}[]>([]);
  const [rewardShow, setRewardShow] = useState<{
    show: boolean;
    title: string;
    xp: number;
    gold: number;
    message: string;
  } | null>(null);

  const [questRankFilter, setQuestRankFilter] = useState<string>('ALL');
  const [questTypeFilter, setQuestTypeFilter] = useState<string>('ALL');
  const [questSortOrder, setQuestSortOrder] = useState<'rank' | 'date'>('rank');
  const [hasNotificationPermission, setHasNotificationPermission] = useState(false);

  useEffect(() => {
    if ('Notification' in window) {
      setHasNotificationPermission(Notification.permission === 'granted');
    }
  }, []);

  const handleRequestNotifications = async () => {
    const granted = await requestNotificationPermission();
    setHasNotificationPermission(granted);
    if (granted) {
      showNotification('Уведомления включены!', { body: 'Теперь вы будете получать оповещения о внезапных квестах.' });
    }
  };

  const handleSystemChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!systemChatInput.trim() || isAiLoading) return;

    const userMessage = systemChatInput;
    setSystemChatInput('');
    setSystemChatHistory(prev => [...prev, { role: 'user', content: userMessage }]);
    
    setIsAiLoading(true);
    try {
      if (userMessage.toLowerCase().includes('sudden') || userMessage.toLowerCase().includes('событие') || userMessage.toLowerCase().includes('квест')) {
          if (!suddenQuest) {
              setTriggerSuddenQuest();
              setSystemChatHistory(prev => [...prev, { role: 'model', content: "ВНИМАНИЕ: По вашему запросу инициирована внеочередная проверка способностей. Внезапный квест активирован." }]);
              setIsAiLoading(false);
              return;
          }
      }
      const response = await continueSystemChat(userMessage);
      setSystemChatHistory(prev => [...prev, { role: 'model', content: response }]);
    } catch (err: any) {
      setSystemChatHistory(prev => [...prev, { role: 'model', content: `ВНИМАНИЕ: ${err.message || 'Ошибка канала связи. Ключ API может быть не настроен.'}` }]);
    } finally {
      setIsAiLoading(false);
    }
  };

  const [dailyTip, setDailyTip] = useState<{ text: string, date: string } | null>(() => {
    const saved = localStorage.getItem('system_daily_tip');
    if (!saved) return null;
    try {
      return JSON.parse(saved);
    } catch {
      return null;
    }
  });

  const [newQuest, setNewQuest] = useState({
    title: '',
    description: '',
    difficulty: 'E' as Quest['difficulty'],
    type: 'one-time' as Quest['type'],
    periodicity: 'daily' as Quest['periodicity'],
    periodicityDays: [0, 1, 2, 3, 4, 5, 6],
    skillIds: [] as string[],
    subtasks: [] as string[],
    isMain: false,
    imageUrl: ''
  });

  const [newSkill, setNewSkill] = useState({
    name: '',
    description: '',
    rank: 'E' as Skill['rank'],
    icon: 'Sparkles',
    parentId: ''
  });

  const [editProfile, setEditProfile] = useState({
    name: stats.name,
    gold: stats.gold,
    status: stats.status
  });

  // Effects
  useEffect(() => {
    const checkDailyTip = async () => {
      const today = new Date().toISOString().split('T')[0];
      if (!dailyTip || dailyTip.date !== today) {
        const tipText = await generateDailyTip();
        const newTip = { text: tipText, date: today };
        setDailyTip(newTip);
        localStorage.setItem('system_daily_tip', JSON.stringify(newTip));
      }
    };
    checkDailyTip();
  }, [dailyTip]);

  useEffect(() => {
    if (stats.level >= 10 && stats.professionTier === 0) {
      setIsJobChangeOpen(true);
    }
  }, [stats.level, stats.professionTier]);

  // Logic and derived data
  const activeQuest = quests.find(q => q.id === selectedQuest?.id) || selectedQuest;
  const activeSkill = skills.find(s => s.id === selectedSkill?.id) || selectedSkill;

  const sortedQuests = useMemo(() => {
    const today = new Date().getDay();
    let filtered = quests.filter(q => {
       const isDone = q.completed || q.failed;
       
       if (showCompleted && !isDone) return false;
       if (!showCompleted && isDone) return false;

       if (!showCompleted && q.type === 'periodic') {
         const isScheduledToday = 
           q.periodicity === 'daily' || 
           (q.periodicityDays && q.periodicityDays.includes(today));
         
         if (!isScheduledToday) return false;
       }

       return true;
    });
    
    if (questRankFilter !== 'ALL') {
      filtered = filtered.filter(q => q.difficulty === questRankFilter);
    }
    
    if (questTypeFilter !== 'ALL') {
      filtered = filtered.filter(q => q.type === questTypeFilter);
    }

    return filtered.sort((a, b) => {
      if (a.isMain) return -1;
      if (b.isMain) return 1;

      if (questSortOrder === 'rank') {
        return RANK_ORDER.indexOf(b.difficulty) - RANK_ORDER.indexOf(a.difficulty);
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [quests, showCompleted, questRankFilter, questTypeFilter, questSortOrder]);

  const sortedSkills = useMemo(() => {
    return [...skills].sort((a, b) => RANK_ORDER.indexOf(b.rank) - RANK_ORDER.indexOf(a.rank));
  }, [skills]);

  const mainQuest = useMemo(() => {
    const today = new Date().getDay();
    return quests.find(q => {
      if (!q.isMain || q.completed) return false;
      if (q.type === 'periodic') {
        const isScheduledToday = 
          q.periodicity === 'daily' || 
          (q.periodicityDays && q.periodicityDays.includes(today));
        return isScheduledToday;
      }
      return true;
    });
  }, [quests]);

  // Handlers
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.05
      }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20, scale: 0.98 },
    visible: { 
      opacity: 1, 
      y: 0, 
      scale: 1,
      transition: { type: 'spring' as const, damping: 25, stiffness: 300 } 
    }
  };

  const handleAddQuest = async (e: React.FormEvent) => {
    e.preventDefault();
    
    let finalImageUrl = newQuest.imageUrl;
    
    // If no URL provided, generate AI placeholder
    if (!finalImageUrl && newQuest.title) {
      setIsAiLoading(true);
      const generatedUrl = await generateQuestImage(newQuest.title, newQuest.difficulty);
      if (generatedUrl) {
        finalImageUrl = generatedUrl;
      }
      setIsAiLoading(false);
    }

    if (isEditingQuest && editingQuestId) {
      updateQuest(editingQuestId, {
        ...newQuest,
        imageUrl: finalImageUrl,
        rewardXp: XP_PER_DIFFICULTY[newQuest.difficulty],
        rewardGold: GOLD_PER_DIFFICULTY[newQuest.difficulty],
        subtasks: newQuest.subtasks.map(t => {
          const existing = quests.find(q => q.id === editingQuestId)?.subtasks?.find(st => st.title === t);
          return existing ? existing : { id: Math.random().toString(36).substr(2, 9), title: t, completed: false };
        })
      });
    } else {
      addQuest({
        ...newQuest,
        imageUrl: finalImageUrl,
        rewardXp: XP_PER_DIFFICULTY[newQuest.difficulty],
        rewardGold: GOLD_PER_DIFFICULTY[newQuest.difficulty],
        subtasks: newQuest.subtasks.map(t => ({ id: Math.random().toString(36).substr(2, 9), title: t, completed: false }))
      });
    }
    setNewQuest({
      title: '', description: '', difficulty: 'E', type: 'one-time', periodicity: 'daily', periodicityDays: [0, 1, 2, 3, 4, 5, 6], skillIds: [], subtasks: [], isMain: false, imageUrl: ''
    });
    setIsAddQuestOpen(false);
    setIsEditingQuest(false);
    setEditingQuestId(null);
  };

  const handleEditQuest = (quest: Quest) => {
    setNewQuest({
      title: quest.title,
      description: quest.description,
      difficulty: quest.difficulty,
      type: quest.type,
      periodicity: quest.periodicity || 'daily',
      periodicityDays: quest.periodicityDays || [0, 1, 2, 3, 4, 5, 6],
      skillIds: quest.skillIds,
      subtasks: quest.subtasks?.map(st => st.title) || [],
      isMain: quest.isMain,
      imageUrl: quest.imageUrl || ''
    });
    setIsEditingQuest(true);
    setEditingQuestId(quest.id);
    setIsAddQuestOpen(true);
    setSelectedQuest(null);
  };

  const handleAiQuestDesc = async () => {
    if (!newQuest.title) return;
    setIsAiLoading(true);
    try {
      const desc = await generateQuestDescription(newQuest.title, newQuest.difficulty);
      setNewQuest(prev => ({ ...prev, description: desc }));
    } catch (err: any) {
      addSystemMessage('WARNING', `Ошибка Системы: ${err.message || 'не удалось пробудить описание'}`);
    } finally {
      setIsAiLoading(false);
    }
  };

  const handleAiQuestImage = async () => {
    if (!newQuest.title) return;
    setIsAiLoading(true);
    try {
      const url = await generateQuestImage(newQuest.title, newQuest.difficulty);
      if (url) {
        setNewQuest(prev => ({ ...prev, imageUrl: url }));
      } else {
        addSystemMessage('WARNING', 'Система: Визуализация отклонена. Проверьте параметры квеста.');
      }
    } catch (err: any) {
      addSystemMessage('WARNING', `Сбой визуализации: ${err.message || 'Ошибка канала связи'}`);
    } finally {
      setIsAiLoading(false);
    }
  };

  const handleAddSkill = (e: React.FormEvent) => {
    e.preventDefault();
    if (isEditingSkill && editingSkillId) {
      updateSkill(editingSkillId, {
        name: newSkill.name.toUpperCase(),
        description: newSkill.description,
        rank: newSkill.rank,
        icon: newSkill.icon,
        parentId: newSkill.parentId || undefined
      });
    } else {
      addSkill(newSkill.name, '', newSkill.icon, newSkill.description, newSkill.rank, newSkill.parentId || undefined);
    }
    setNewSkill({ name: '', description: '', rank: 'E', icon: 'Sparkles', parentId: '' });
    setIsAddSkillOpen(false);
    setIsEditingSkill(false);
    setEditingSkillId(null);
  };

  const handleEditSkill = (skill: Skill) => {
    setNewSkill({
      name: skill.name,
      description: skill.description || '',
      rank: skill.rank,
      icon: skill.icon,
      parentId: skill.parentId || ''
    });
    setIsEditingSkill(true);
    setEditingSkillId(skill.id);
    setIsAddSkillOpen(true);
    setSelectedSkill(null);
  };

  const handleAiSkillDesc = async () => {
    if (!newSkill.name) return;
    setIsAiLoading(true);
    try {
      const desc = await generateSkillDescription(newSkill.name, newSkill.rank);
      setNewSkill(prev => ({ ...prev, description: desc }));
    } catch (err: any) {
      addSystemMessage('WARNING', `Ошибка Системы: ${err.message || 'не удалось пробудить описание'}`);
    } finally {
      setIsAiLoading(false);
    }
  };

  const handleCompleteQuest = async (quest: Quest) => {
    const isStreakQuest = quest.type === 'periodic';
    const oldStreak = quest.streak || 0;
    
    // Calculate rewards before completion triggers state resets
    const multiplier = quest.type === 'periodic' && (quest.streak || 0) > 0 ? 1 + ((quest.streak || 0) * 0.1) : 1;
    const gainedXp = Math.round(quest.rewardXp * multiplier);
    const gainedGold = Math.round(quest.rewardGold * multiplier);

    const systemSentences = [
      "Герой доказал свою силу! Лимиты разума преодолены.",
      "Контракт успешно исполнен. Системные ресурсы повышены.",
      "Хаос отступает под натиском вашей железной дисциплины.",
      "Влияние Прокрастинатора временно подавлено на 100%.",
      "Принудительная синхронизация воли завершена успешно."
    ];
    const randomMessage = systemSentences[Math.floor(Math.random() * systemSentences.length)];

    completeQuest(quest.id);
    setSelectedQuest(null);

    setRewardShow({
      show: true,
      title: quest.title,
      xp: gainedXp,
      gold: gainedGold,
      message: randomMessage
    });

    if (isStreakQuest) {
      if (oldStreak + 1 >= 3) {
        setOnizukaMessage(`ХОРОШО ИДЕШЬ, ${stats.name.toUpperCase()}! СЕРИЯ ${oldStreak + 1}! ВОТ ЭТО Я ПОНИМАЮ — НАСТОЯЩИЙ МУЖИК!`);
      } else if (oldStreak + 1 === 1) {
        setOnizukaMessage(`НАЧАЛО ПОЛОЖЕНО. ТЕПЕРЬ ГЛАВНОЕ — ДИСЦИПЛИНА!`);
      }
      
      setTimeout(() => setOnizukaMessage(null), 5000);
    }
  };

  const handleSaveProfile = () => {
    updateStats(editProfile);
    setIsSettingsOpen(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeQuest) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      const img = new Image();
      img.src = reader.result as string;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_LIMIT = 400; // Optimize for extremely lightweight preview storage to eliminate any lagging
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_LIMIT) {
            height *= MAX_LIMIT / width;
            width = MAX_LIMIT;
          }
        } else {
          if (height > MAX_LIMIT) {
            width *= MAX_LIMIT / height;
            height = MAX_LIMIT;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);
        
        const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.5); // 0.5 is optimal size/quality ratio
        addQuestPhoto(activeQuest.id, compressedDataUrl);
      };
    };
    reader.readAsDataURL(file);
    // Reset input so the same file can be selected again
    e.target.value = '';
  };

  const handleJobChange = (newProfession: string) => {
    updateStats({ profession: newProfession, professionTier: 1 });
    setIsJobChangeOpen(false);
  };

  const RANK_COLOR_CLASS = stats.professionTier > 0 
    ? (stats.profession === 'МАСТЕР ДИСЦИПЛИНЫ' ? 'from-amber-500 to-orange-600' : 
       stats.profession === 'АРХИТЕКТОР ЗНАНИЙ' ? 'from-blue-500 to-cyan-400' :
       stats.profession === 'СТРАТЕГ ЖИЗНИ' ? 'from-indigo-600 to-purple-700' :
       'from-blue-500 to-purple-600')
    : 'from-slate-700 to-slate-900';

  return (
    <div className={`min-h-screen ${isInDangerMode ? 'bg-[#0F0505]' : 'bg-[#0A0A0F]'} text-[#EDE8D8] flex flex-col max-w-md mx-auto relative shadow-2xl border-x ${isInDangerMode ? 'border-[#FF2020]/20' : 'border-white/5'} selection:bg-[#C9A84C]/30 selection:text-white`}>
      {/* Barely visible background pattern of ╳ symbols */}
      {isInDangerMode && (
        <div className="absolute inset-0 pointer-events-none opacity-[0.03] select-none overflow-hidden font-mono text-[10px] leading-relaxed tracking-widest break-words p-4 font-bold text-[#FF2020]">
          {Array(35).fill("╳ ╳ ╳ ╳ ╳ ╳ ╳ ╳ ╳ ╳ ╳ ╳ ╳ ╳ ╳").join("\n")}
        </div>
      )}

      {/* Header */}
      <header className="bg-[#12111A]/90 backdrop-blur-md border-b border-[rgba(201,168,76,0.15)] px-6 py-4 sticky top-0 z-40">
        <div className="flex justify-between items-center">
          <div className="flex flex-col">
            <span className="text-[10px] font-mono font-bold text-[#C9A84C] uppercase tracking-widest animate-pulse">✦ SYSTEM_OS_V4.0_VOID</span>
            <h1 className="font-display text-lg font-semibold tracking-widest uppercase text-white">ИНТЕРФЕЙС ГЕРОЯ</h1>
          </div>
          {activeTab === 'status' && (
            <button onClick={() => { setEditProfile({ name: stats.name, gold: stats.gold, status: stats.status }); setIsSettingsOpen(true); }} className="p-2 text-[#6B6580] hover:text-[#C9A84C] transition-colors border border-[rgba(201,168,76,0.15)] rounded-[2px] bg-[#12111A]">
              <Settings className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 pb-24 overflow-y-auto overflow-x-hidden">
        <AnimatePresence mode="wait">
          {activeTab === 'quests' && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="p-6 space-y-8">
              {/* Main Quest Highlight */}
              {!showCompleted && mainQuest && (
                <div className="relative group cursor-pointer" onClick={() => setSelectedQuest(mainQuest)}>
                  <div className="absolute -inset-0.5 bg-[#C9A84C]/25 rounded-[4px] blur-xs opacity-20 group-hover:opacity-40 transition" />
                  <div className="relative bg-[#12111A] border border-[rgba(201,168,76,0.12)] rounded-[4px] overflow-hidden shadow-xl pl-1">
                    {/* Left rank strip */}
                    <div 
                      className={`absolute left-0 top-0 bottom-0 w-[3px] ${mainQuest.difficulty === 'SSS' ? 'animate-pulse' : ''}`}
                      style={{
                        background: mainQuest.difficulty === 'SSS' 
                          ? 'linear-gradient(to bottom, #8B7FD4, #C9A84C, #FF2020)'
                          : VOID_RANK_COLORS[mainQuest.difficulty] || '#6B6580'
                      }}
                    />
                    <div className="h-32 w-full bg-[#0A0A0F] overflow-hidden relative">
                      <img 
                        src={mainQuest.imageUrl || "https://images.unsplash.com/photo-1550684848-fac1c5b4e853?q=80&w=400&h=200&auto=format&fit=crop"} 
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" 
                        alt="Quest"
                        referrerPolicy="no-referrer"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#12111A] via-transparent to-transparent" />
                      <div className="absolute top-3 left-3 px-2 py-1 bg-[#12111A]/90 backdrop-blur-sm border border-[rgba(201,168,76,0.12)] rounded-[2px] flex items-center gap-1.5 shadow-sm">
                        <Star className="w-3 h-3 text-[#C9A84C] fill-[#C9A84C]" />
                        <span className="text-[10px] font-bold text-[#EDE8D8] font-mono">ГЛАВНАЯ ЦЕЛЬ</span>
                      </div>
                    </div>
                    <div className="p-5">
                      <div className="flex justify-between items-start mb-2">
                        <h2 className="font-display text-lg uppercase font-bold text-[#EDE8D8] leading-tight tracking-wide">{mainQuest.title}</h2>
                        <span 
                          className="px-2 py-0.5 rounded-[2px] text-[10px] font-black text-[#0A0A0F] shadow-sm font-mono"
                          style={{
                            background: mainQuest.difficulty === 'SSS' 
                              ? 'linear-gradient(135deg, #8B7FD4, #C9A84C, #FF2020)'
                              : VOID_RANK_COLORS[mainQuest.difficulty] || '#6B6580'
                          }}
                        >
                          RANK {mainQuest.difficulty}
                        </span>
                      </div>
                      <p className="text-sm text-[#6B6580] line-clamp-2 leading-relaxed mb-4">{mainQuest.description}</p>
                      <div className="flex items-center gap-4">
                        <div className="flex-1 h-2 bg-[#0A0A0F] rounded-[2px] overflow-hidden border border-white/5">
                          <div className="h-full bg-[#8B7FD4] rounded-[2px]" style={{ width: mainQuest.subtasks?.length ? `${(mainQuest.subtasks.filter(s => s.completed).length / mainQuest.subtasks.length) * 100}%` : '0%' }} />
                        </div>
                        <span className="text-[10px] font-mono font-bold text-[#8B7FD4]">
                          {mainQuest.subtasks?.filter(s => s.completed).length || 0} / {mainQuest.subtasks?.length || 0}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Controls */}
              <div className="space-y-4">
                <div className="flex gap-2">
                  <button 
                    onClick={() => setShowCompleted(false)} 
                    className={`flex-1 py-3 rounded-[2px] border font-mono text-xs font-bold tracking-widest transition-all bg-transparent ${!showCompleted ? 'border-[#C9A84C] text-[#C9A84C]' : 'border-transparent text-[#6B6580] hover:text-[#EDE8D8]'}`}
                  >
                    АКТИВНЫЕ
                  </button>
                  <button 
                    onClick={() => setShowCompleted(true)} 
                    className={`flex-1 py-3 rounded-[2px] border font-mono text-xs font-bold tracking-widest transition-all bg-transparent ${showCompleted ? 'border-[#C9A84C] text-[#C9A84C]' : 'border-transparent text-[#6B6580] hover:text-[#EDE8D8]'}`}
                  >
                    ЗАВЕРШЕННЫЕ
                  </button>
                </div>
                
                <div className="flex gap-2 items-center">
                   <div className="flex-1 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                      {['ALL', 'E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'].map(r => (
                        <button 
                          key={r} 
                          onClick={() => setQuestRankFilter(r)}
                          className={`px-4 py-1.5 rounded-[2px] border text-[10px] font-bold font-mono transition-all whitespace-nowrap ${
                            questRankFilter === r 
                              ? 'bg-[#0A0A0F] border-[#C9A84C] text-[#C9A84C] shadow-[0_0_8px_rgba(201,168,76,0.3)]' 
                              : 'bg-[#12111A] border-white/5 text-[#6B6580] hover:border-white/10'
                          }`}
                        >
                          {r}
                        </button>
                      ))}
                   </div>
                   <div className="w-px h-8 bg-white/10" />
                   <button 
                      onClick={() => setQuestTypeFilter(questTypeFilter === 'ALL' ? 'periodic' : questTypeFilter === 'periodic' ? 'composite' : questTypeFilter === 'composite' ? 'one-time' : 'ALL')}
                      className="p-2.5 bg-[#1A2235] border border-white/10 rounded-md text-[#94A3B8] hover:text-[#3B82F6] transition-colors"
                   >
                      <Filter className="w-4 h-4" />
                   </button>
                </div>
              </div>

              {/* Quests List */}
              <motion.div variants={containerVariants} className="space-y-4 min-h-[300px]">
                {sortedQuests.length === 0 ? (
                  <motion.div variants={itemVariants} className="flex flex-col items-center justify-center py-12 text-center border border-dashed border-[#C9A84C]/25 rounded-[4px] bg-[#12111A]/60 px-4 font-mono">
                    <div className="text-3xl text-[#6B6580]/40 mb-3 select-none drop-shadow-[0_0_8px_rgba(107,101,128,0.2)] animate-pulse">✦</div>
                    <p className="text-xs font-mono font-bold tracking-[0.15em] text-[#6B6580] flex items-center justify-center gap-1.5 uppercase">
                      <span>SYSTEM SCANNING REALITY...</span>
                      <span className="animate-terminal-blink text-[#C9A84C]">_</span>
                    </p>
                  </motion.div>
                ) : (
                  sortedQuests.map((quest) => (
                    <motion.div 
                      variants={itemVariants}
                      whileHover={{ scale: 1.01, transition: { duration: 0.2 } }}
                      whileTap={{ scale: 0.99 }}
                      layout
                      key={quest.id} 
                      onClick={() => setSelectedQuest(quest)}
                      className={`p-4 pl-6 rounded-[4px] border transition-all cursor-pointer flex items-center gap-4 group relative overflow-hidden
                        ${isInDangerMode 
                          ? 'border-[#FF2020]/40 bg-[#0F0505] animate-danger-pulse' 
                          : 'border-[rgba(201,168,76,0.12)] bg-[#12111A] hover:border-[#C9A84C]/35'
                        } ${quest.failed ? 'opacity-65' : ''}`}
                    >
                      {/* Special Effects for High Ranks */}
                      {['S', 'SS', 'SSS'].includes(quest.difficulty) && (
                        <div className={`absolute inset-0 opacity-10 pointer-events-none bg-linear-to-br ${
                          quest.difficulty === 'SSS' ? 'from-blue-500 via-purple-500 to-slate-900' :
                          quest.difficulty === 'SS' ? 'from-red-500 via-rose-300 to-transparent' :
                          'from-[#F59E0B] via-amber-200 to-transparent'
                        }`} />
                      )}

                      <div 
                        className="w-10 h-10 rounded-[2px] shrink-0 flex items-center justify-center font-display font-semibold text-[#0A0A0F] shadow-sm relative z-10 transition-transform group-hover:scale-105"
                        style={{
                          background: quest.difficulty === 'SSS' 
                            ? 'linear-gradient(135deg, #8B7FD4, #C9A84C, #FF2020)'
                            : VOID_RANK_COLORS[quest.difficulty] || '#6B6580'
                        }}
                      >
                        {quest.difficulty}
                        {quest.difficulty === 'SSS' && (
                          <motion.div 
                            animate={{ opacity: [0.4, 0.8, 0.4] }}
                            transition={{ repeat: Infinity, duration: 2 }}
                            className="absolute -inset-1 border border-white/30 rounded-[2px]" 
                          />
                        )}
                        {(quest.streak || 0) > 0 && (
                          <motion.div 
                            animate={{ scale: [1, 1.2, 1], opacity: [0.5, 0.8, 0.5] }}
                            transition={{ repeat: Infinity, duration: 1.5 }}
                            className="absolute -top-1 -right-1"
                          >
                            <Flame className="w-4 h-4 text-[#FF6B35] fill-[#FF6B35]" />
                          </motion.div>
                        )}
                      </div>

                      <div className="flex-1 min-w-0 relative z-10">
                        <div className="flex justify-between items-start">
                          <h4 className={`font-mono text-sm font-bold truncate leading-tight transition-colors uppercase ${
                            quest.difficulty === 'SSS' ? 'text-[#8B7FD4] font-black' : 'text-[#EDE8D8] group-hover:text-[#C9A84C]'
                          }`}>
                            {quest.title}
                          </h4>
                          {(quest.streak || 0) > 1 && (
                            <div className="flex items-center gap-0.5 bg-[#FF6B35]/15 border border-[#FF6B35]/35 px-1.5 py-0.5 rounded-[2px] text-[8px] font-black text-[#FF6B35]">
                              <Flame className="w-2.5 h-2.5 fill-[#FF6B35] text-[#FF6B35]" />
                              {quest.streak}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-3 mt-1.5 opacity-80">
                          <span className="text-[10px] font-mono font-bold uppercase tracking-widest flex items-center gap-1 text-[#6B6580]">
                            {quest.failed ? <X className="w-3 h-3 text-[#FF2020]" /> : (quest.type === 'periodic' ? <Calendar className="w-3 h-3 text-[#8B7FD4]" /> : quest.type === 'composite' ? <Layers className="w-3 h-3 text-emerald-500" /> : <CheckCircle2 className="w-3 h-3 text-[#6B6580]" />)}
                            {quest.type === 'periodic' ? "Периодический" : quest.type === 'composite' ? "Составной" : "Разовый"}
                          </span>
                        </div>
                      </div>
                      <ChevronRight className={`w-4 h-4 transition-all ${
                        quest.difficulty === 'SSS' ? 'text-[#8B7FD4]' : 'text-[#6B6580]'
                      } group-hover:text-[#C9A84C] group-hover:translate-x-1`} />
                    </motion.div>
                  ))
                )}
              </motion.div>

              {/* Add Button */}
              {!showCompleted && (
                <button 
                  onClick={() => setIsAddQuestOpen(true)}
                  className="w-full py-4 bg-[#12111A] border border-dashed border-[rgba(201,168,76,0.2)] rounded-[4px] flex flex-col items-center justify-center gap-2 hover:border-[#C9A84C]/50 hover:bg-[#C9A84C]/5 transition-all group"
                >
                  <Plus className="w-5 h-5 text-[#6B6580] group-hover:text-[#C9A84C] transition-transform group-hover:rotate-90" />
                  <span className="text-[10px] font-mono font-bold text-[#6B6580] uppercase tracking-[0.2em] group-hover:text-[#C9A84C]">ПРИНЯТЬ НОВЫЙ КОНТРАКТ</span>
                </button>
              )}
            </motion.div>
          )}

          {activeTab === 'status' && (
            <motion.div 
              key="status"
              variants={containerVariants}
              initial="hidden"
              animate="visible"
              exit={{ opacity: 0, x: -20, transition: { duration: 0.15 } }}
              className="p-6 space-y-8"
            >
              {/* Profile Card */}
              <motion.div variants={itemVariants} className="bg-[#12111A] border border-[rgba(201,168,76,0.15)] rounded-[4px] p-6 relative overflow-hidden shadow-xl">
                 <div className="absolute top-4 right-4 z-20">
                   <button 
                     onClick={() => setIsSystemChatOpen(true)}
                    className="p-2 bg-[#12111A] hover:bg-[#1E1C2C] border border-[#C9A84C]/35 rounded-[2px] transition-all group animate-pulse"
                  >
                    <Sparkles className="w-4 h-4 text-[#C9A84C] group-hover:scale-110 transition-transform" />
                   </button>
                 </div>
                 <div className="absolute top-0 right-0 w-32 h-32 rounded-full blur-[60px] opacity-10 -mr-16 -mt-16 bg-[#C9A84C]" />
                 <div className="relative z-10 flex flex-col items-center text-center">
                    <div className="w-20 h-20 rounded-sm border border-[#C9A84C]/25 p-1 mb-3 bg-[#0A0A0F]">
                       <img src={stats.avatarUrl || "https://api.dicebear.com/7.x/pixel-art/svg?seed=" + stats.name} className="w-full h-full object-cover rounded-none" alt="Avatar" />
                    </div>
                    <h2 className="font-display text-xl font-bold tracking-widest text-[#EDE8D8] uppercase">{stats.name} <span className="text-xs text-[#C9A84C] font-mono tracking-widest pl-1">LV.{stats.level}</span></h2>
                    <div className="flex items-center gap-1.5 mt-2 px-3 py-1 rounded-[2px] border border-[rgba(201,168,76,0.15)] bg-[#12111A] text-[#C9A84C]">
                       <Flame className="w-3 h-3 text-[#C9A84C]" />
                       <span className="text-[9px] font-bold tracking-widest font-mono text-[#C9A84C]">{stats.status.toUpperCase()}</span>
                    </div>
                 </div>
                 {stats.health <= 0 && (
                   <div className="absolute inset-0 bg-rose-600/90 backdrop-blur-sm flex flex-col items-center justify-center z-50 text-center p-6">
                      <div className="w-16 h-16 bg-white/20 rounded-full flex items-center justify-center mb-4 animate-bounce">
                         <Activity className="w-8 h-8 text-white" />
                      </div>
                      <h3 className="font-display text-2xl font-black mb-2 italic">КРИТИЧЕСКОЕ ПОВРЕЖДЕНИЕ</h3>
                      <p className="text-[10px] uppercase font-bold tracking-[0.2em] opacity-80 leading-relaxed max-w-[200px]">Здоровье на нуле. Система временно заблокирована. Требуется немедленное восстановление сил.</p>
                      <button 
                        onClick={() => updateStats({ health: 100 })}
                        className="mt-6 px-6 py-2 bg-white text-rose-600 rounded-full font-display font-bold text-[10px] tracking-widest hover:bg-slate-100 transition-colors"
                      >
                        ВОСКРЕСИТЬ СЕБЯ
                      </button>
                   </div>
                 )}
              </motion.div>

              <motion.div variants={itemVariants} className="grid grid-cols-2 gap-4">
                 {[
                   { label: 'ПРОФЕССИЯ', value: stats.profession, icon: Sword, color: 'text-[#C9A84C]', bg: 'bg-[#C9A84C]/5 border border-[#C9A84C]/20' },
                   { label: 'ЗДОРОВЬЕ', value: `${stats.health}/${stats.maxHealth}`, icon: Heart, color: 'text-[#FF2020] drop-shadow-[0_0_3px_#FF2020]', bg: 'bg-[#FF2020]/5 border border-[#FF2020]/20' },
                   { label: 'УРОВЕНЬ', value: stats.level, icon: Trophy, color: 'text-[#8B7FD4]', bg: 'bg-[#8B7FD4]/5 border border-[#8B7FD4]/20' },
                   { label: 'ЗОЛОТО', value: stats.gold.toLocaleString(), icon: Coins, color: 'text-[#C9A84C] drop-shadow-[0_0_2px_#C9A84C]', bg: 'bg-[#C9A84C]/5 border border-[#C9A84C]/20' },
                 ].map((stat, i) => (
                   <div key={i} className="bg-[#12111A] border border-[rgba(201,168,76,0.12)] p-4 rounded-[4px] shadow-xs">
                      <div className={`w-8 h-8 rounded-[2px] ${stat.bg} ${stat.color} flex items-center justify-center mb-3`}>
                         <stat.icon className="w-4 h-4" />
                      </div>
                      <span className="text-[9px] font-bold text-[#6B6580] uppercase tracking-widest block mb-1 font-mono">{stat.label}</span>
                      <span className="font-mono text-base font-bold text-[#EDE8D8]">{stat.value}</span>
                   </div>
                 ))}


                 <div className="col-span-2 bg-[#12111A] border border-[rgba(201,168,76,0.12)] p-4 rounded-[4px] shadow-lg">
                    <div className="flex justify-between items-center mb-3">
                       <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-[2px] bg-[#8B7FD4]/10 text-[#8B7FD4] flex items-center justify-center">
                             <Activity className="w-4 h-4" />
                          </div>
                          <span className="text-[9px] font-bold text-[#6B6580] uppercase tracking-widest font-mono">ОПЫТ</span>
                       </div>
                       <span className="font-mono text-xs font-bold text-[#8B7FD4]">{stats.xp} / {stats.maxXp}</span>
                    </div>
                    {/* 10-segmented progress bar */}
                    <div className="flex gap-[3px] items-center">
                       {Array.from({ length: 10 }).map((_, segmentIndex) => {
                         const percentFilled = (stats.xp / stats.maxXp) * 100;
                         const isFilled = (segmentIndex + 1) * 10 <= percentFilled;
                         return (
                           <div 
                             key={segmentIndex}
                             className={`h-3 flex-1 transition-all duration-300 rounded-[1px] ${
                               isFilled 
                                 ? 'bg-[#8B7FD4] shadow-[0_0_8px_#8B7FD4]' 
                                 : 'bg-[#1E1D2A]'
                             }`}
                           />
                         );
                       })}
                    </div>
                 </div>
              </motion.div>

              {/* Main Quest Mini View */}
              {mainQuest && (
                <div className="bg-[#12111A] border border-[rgba(201,168,76,0.12)] p-5 rounded-[4px] shadow-lg">
                   <span className="text-[9px] font-bold text-[#8B7FD4] uppercase tracking-widest block mb-3 font-mono">АКТУАЛЬНАЯ ЦЕЛЬ</span>
                   <div className="flex items-center justify-between">
                      <h4 className="font-mono font-bold text-[#EDE8D8] truncate mr-4 uppercase text-sm">{mainQuest.title}</h4>
                      <button onClick={() => setActiveTab('quests')} className="text-[10px] font-bold text-[#C9A84C] hover:underline uppercase tracking-wider font-mono">ПЕРЕЙТИ</button>
                   </div>
                </div>
              )}

              {/* AI Advice/Daily Insight */}
              <div className="bg-[#12111A] border border-[rgba(201,168,76,0.12)] p-5 rounded-[4px] text-[#EDE8D8] shadow-xl relative overflow-hidden">
                 <div className="absolute top-0 right-0 w-32 h-32 bg-[#C9A84C] rounded-full blur-[60px] opacity-[0.06] -mr-16 -mt-16" />
                 <div className="relative z-10 space-y-3">
                    <div className="flex items-center justify-between">
                       <div className="flex items-center gap-2">
                          <Brain className="w-4 h-4 text-[#C9A84C]" />
                          <span className="text-[9px] font-bold tracking-widest text-[#C9A84C] uppercase font-mono">СИСТЕМНЫЙ СОВЕТ КУРАТОРА ОНИДЗУКИ</span>
                       </div>
                       <motion.button 
                          whileHover={{ rotate: 180 }}
                          transition={{ duration: 0.5 }}
                          onClick={async () => {
                             const tip = await generateDailyTip();
                             const today = new Date().toISOString().split('T')[0];
                             const newTip = { text: tip, date: today };
                             setDailyTip(newTip);
                             localStorage.setItem('system_daily_tip', JSON.stringify(newTip));
                          }}
                          className="p-1 hover:bg-white/5 rounded-[2px] border border-white/5 transition-colors cursor-pointer"
                       >
                          <RotateCcw className="w-3 h-3 text-[#6B6580]" />
                       </motion.button>
                    </div>
                    <p className="text-sm font-medium text-[#EDE8D8] leading-relaxed italic">
                      "{dailyTip?.text || "Твои действия в реальности — это топливо для Системы. Каждая минута концентрации, каждый километр бега — это кирпич в фундаменте твоего превосходства."}"
                    </p>
                    <div className="flex justify-end">
                       <span className="text-[8px] font-black text-[#6B6580] uppercase tracking-[0.2em] font-mono">EIKICHI ONIZUKA // SYSTEM_COACH_V3.0</span>
                    </div>
                 </div>
              </div>
            </motion.div>
          )}

          {activeTab === 'skills' && (
            <motion.div 
              key="skills"
              variants={containerVariants}
              initial="hidden"
              animate="visible"
              exit={{ opacity: 0, x: -20, transition: { duration: 0.15 } }}
              className="p-6 space-y-8"
            >
              <motion.div variants={itemVariants} className="flex justify-between items-center bg-[#12111A] p-4 rounded-[4px] border border-[rgba(201,168,76,0.12)] shadow-lg">
                 <h2 className="font-display font-bold text-[#EDE8D8] uppercase tracking-wider text-base">НАВЫКИ</h2>
                 <div className="flex bg-[#0A0A0F] p-1 rounded-[4px] border border-white/5">
                    <button 
                      onClick={() => setIsTreeView(false)}
                      className={`px-3 py-1 text-[10px] font-sans font-bold transition-all transition-colors cursor-pointer focus:outline-none ${!isTreeView ? 'border border-[#C9A84C] text-[#C9A84C] shadow-[0_0_8px_#C9A84C] rounded-[2px]' : 'text-[#6B6580] border-none bg-transparent'}`}
                    >
                      СПИСОК
                    </button>
                    <button 
                      onClick={() => setIsTreeView(true)}
                      className={`ml-1 px-3 py-1 text-[10px] font-sans font-bold transition-all transition-colors cursor-pointer focus:outline-none ${isTreeView ? 'border border-[#C9A84C] text-[#C9A84C] shadow-[0_0_8px_#C9A84C] rounded-[2px]' : 'text-[#6B6580] border-none bg-transparent'}`}
                    >
                      ДРЕВО
                    </button>
                 </div>
              </motion.div>

              {isTreeView ? (
                <motion.div variants={itemVariants}>
                  <SkillTree skills={skills} onSkillClick={(skill) => setSelectedSkill(skill)} />
                </motion.div>
              ) : (
                <motion.div variants={containerVariants} className="grid gap-4">
                  {sortedSkills.length === 0 ? (
                    <motion.div variants={itemVariants} className="flex flex-col items-center justify-center py-20 text-center border border-dashed border-[rgba(201,168,76,0.15)] rounded-[4px] bg-[#12111A]/60 px-4">
                      <div className="text-3xl text-[#6B6580]/40 mb-3 select-none drop-shadow-[0_0_8px_rgba(107,101,128,0.2)] animate-pulse">⟁</div>
                      <p className="text-xs font-mono font-bold uppercase tracking-[0.15em] text-[#6B6580] flex items-center justify-center gap-1.5">
                        <span>SYSTEM SCANNING REALITY...</span>
                        <span className="animate-terminal-blink text-[#C9A84C]">_</span>
                      </p>
                    </motion.div>
                  ) : (
                    sortedSkills.map((skill) => {
                      const Icon = ICON_MAP[skill.icon] || Sparkles;
                      const isHighTier = ['S', 'SS', 'SSS'].includes(skill.rank);
                      return (
                        <motion.div 
                          variants={itemVariants}
                          whileHover={{ scale: 1.01, transition: { duration: 0.2 } }}
                          whileTap={{ scale: 0.99 }}
                          layout
                          key={skill.id} 
                          onClick={() => setSelectedSkill(skill)}
                          className="p-4 rounded-[4px] border border-[rgba(201,168,76,0.12)] bg-[#12111A] transition-all cursor-pointer flex items-center gap-4 group relative overflow-hidden pl-5 hover:border-[#C9A84C]/55 shadow-md"
                        >
                           {/* Rank left border strip */}
                           <div 
                             className={`absolute left-0 top-0 bottom-0 w-[3px] ${skill.rank === 'SSS' ? 'animate-pulse' : ''}`}
                             style={{
                               background: skill.rank === 'SSS' 
                                 ? 'linear-gradient(to bottom, #8B7FD4, #C9A84C, #FF2020)'
                                 : VOID_RANK_COLORS[skill.rank] || '#6B6580'
                             }}
                           />

                           <div className="w-10 h-10 rounded-[2px] bg-[#0A0A0F] border border-white/5 flex items-center justify-center shrink-0 relative z-10 text-[#6B6580] group-hover:text-[#EDE8D8] transition-colors">
                              <Icon className="w-5 h-5" />
                           </div>
                           <div className="flex-1 min-w-0 relative z-10">
                              <h4 className="font-mono text-sm font-bold truncate leading-tight uppercase text-[#EDE8D8]">
                                {skill.name}
                              </h4>
                              <div className="flex items-center gap-3 mt-1 opacity-70">
                                 <span className="text-[10px] font-mono tracking-wider font-bold text-[#8B7FD4]">
                                   УРОВЕНЬ {skill.level}
                                 </span>
                              </div>
                           </div>
                           <div 
                             className={`font-display text-2xl font-black relative z-10 transition-shadow ${
                               skill.rank === 'SSS' ? 'animate-pulse' : ''
                             }`}
                             style={{
                               color: VOID_RANK_COLORS[skill.rank] || '#6B6580',
                               textShadow: skill.rank === 'SSS' ? '0 0 10px rgba(139, 127, 212, 0.4)' : undefined
                             }}
                           >
                              {skill.rank}
                           </div>
                        </motion.div>
                      );
                    })
                  )}

                  <motion.button 
                    variants={itemVariants}
                    onClick={() => setIsAddSkillOpen(true)}
                    className="w-full py-8 bg-[#12111A] border border-dashed border-[#C9A84C]/25 rounded-[4px] flex flex-col items-center justify-center gap-2 hover:border-[#C9A84C] hover:bg-[#C9A84C]/5 transition-all group cursor-pointer"
                  >
                    <Plus className="w-6 h-6 text-[#6B6580] group-hover:text-[#C9A84C] transition-all group-hover:scale-110" />
                    <span className="text-[10px] font-sans font-bold text-[#6B6580] uppercase tracking-[0.3em] group-hover:text-[#C9A84C]">ПРОБУДИТЬ НОВЫЙ НАВЫК</span>
                  </motion.button>
                </motion.div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Sudden Quest Overlay */}
      <AnimatePresence>
        {suddenQuest && suddenQuest.isActive && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.9, y: 20 }} 
            animate={{ opacity: 1, scale: 1, y: 0 }} 
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="fixed inset-0 z-[300] flex items-center justify-center p-6"
          >
            <div className="absolute inset-0 bg-[#0A0A0F]/85 backdrop-blur-md" />
            <div className="relative w-full max-w-sm bg-[#12111A] border border-[#C9A84C]/60 rounded-[4px] overflow-hidden shadow-[0_0_50px_rgba(201,168,76,0.2)] flex flex-col">
              <div className="absolute top-0 inset-x-0 h-[2px] bg-[#C9A84C]/25">
                <motion.div 
                  initial={{ width: "100%" }}
                  animate={{ width: `${(suddenQuest.remainingSeconds / suddenQuest.durationSeconds) * 100}%` }}
                  transition={{ duration: 1, ease: "linear" }}
                  className="h-full bg-[#C9A84C] shadow-[0_0_12px_#C9A84C]"
                />
              </div>
              
              <div className="p-6 space-y-6">
                <div className="flex flex-col items-center text-center space-y-4">
                  <div className="w-12 h-12 bg-[#0A0A0F] border border-[#C9A84C]/40 rounded-[2px] flex items-center justify-center shadow-[0_0_12px_rgba(201,168,76,0.1)] animate-pulse">
                    <Sparkles className="w-6 h-6 text-[#C9A84C]" />
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold text-[#C9A84C] tracking-[0.3em] uppercase block font-mono">ВНЕЗАПНЫЙ КВЕСТ ПРИНЯТ</span>
                    <h2 className="text-xl font-display font-bold text-[#EDE8D8] leading-tight">{suddenQuest.title}</h2>
                  </div>
                  <p className="text-sm text-[#6B6580] leading-relaxed italic">"{suddenQuest.description}"</p>
                </div>

                <div className="flex flex-col items-center py-2 bg-[#0A0A0F]/50 border border-white/5 rounded-[2px]">
                   <div className="text-3xl font-mono font-black text-[#EDE8D8] tracking-widest">
                      {Math.floor(suddenQuest.remainingSeconds / 60)}:{(suddenQuest.remainingSeconds % 60).toString().padStart(2, '0')}
                   </div>
                   <span className="text-[9px] font-bold text-[#6B6580] tracking-widest uppercase mt-1 font-mono">ВРЕМЯ ИСТЕКАЕТ</span>
                </div>

                <div className="grid grid-cols-2 gap-3 pb-2">
                   <div className="bg-[#0A0A0F] border border-[rgba(201,168,76,0.12)] p-3 rounded-[2px] flex flex-col items-center">
                      <span className="text-[8px] font-bold text-[#6B6580] uppercase tracking-widest mb-1 font-mono">ОПЫТ</span>
                      <span className="text-sm font-bold text-[#8B7FD4] font-mono">+{suddenQuest.rewardXp} XP</span>
                   </div>
                   <div className="bg-[#0A0A0F] border border-[rgba(201,168,76,0.12)] p-3 rounded-[2px] flex flex-col items-center">
                      <span className="text-[8px] font-bold text-[#6B6580] uppercase tracking-widest mb-1 font-mono">ЗОЛОТО</span>
                      <span className="text-sm font-bold text-[#C9A84C] font-mono">+{suddenQuest.rewardGold} G</span>
                   </div>
                </div>

                <button 
                  onClick={completeSuddenQuest}
                  className="w-full py-3.5 bg-[#C9A84C] text-[#0A0A0F] font-display font-bold rounded-[2px] shadow-[0_0_15px_rgba(201,168,76,0.3)] hover:bg-[#EDE8D8] uppercase tracking-widest transform active:scale-98 transition-all cursor-pointer border-none"
                >
                  ВЫПОЛНЕНО
                </button>
                
                <p className="text-[9px] text-center text-[#FF2020] uppercase font-bold tracking-wider font-mono drop-shadow-[0_0_6px_rgba(255,32,32,0.15)] animate-pulse">
                  Провал приведет к потере 10 HP
                </p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dungeon Battle Overlay */}
      <AnimatePresence>
        {dungeon && dungeon.isActive && (
          <motion.div 
            initial={{ opacity: 0 }} 
            animate={{ opacity: 1 }} 
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[200] bg-[#0F0505] flex flex-col"
          >
            {/* Tiled ╳ background pattern */}
            <div className="absolute inset-0 pointer-events-none opacity-[0.03] select-none overflow-hidden font-mono text-[10px] leading-relaxed tracking-widest break-words p-4 font-bold text-[#FF2020] z-0">
               {Array(35).fill("╳ ╳ ╳ ╳ ╳ ╳ ╳ ╳ ╳ ╳ ╳ ╳ ╳ ╳ ╳").join("\n")}
            </div>

            {/* Dark Battle Background */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none z-0">
               <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-[500px] h-[500px] bg-red-900/10 rounded-full blur-[120px] animate-pulse" />
               <div className="absolute bottom-0 inset-x-0 h-64 bg-linear-to-t from-red-600/5 to-transparent" />
               {/* Floating Embers */}
               {[...Array(20)].map((_, i) => (
                 <motion.div 
                   key={i}
                   animate={{ 
                     y: [-10, -100], 
                     x: [0, (Math.random() - 0.5) * 50],
                     opacity: [0, 0.6, 0] 
                   }}
                   transition={{ 
                     repeat: Infinity, 
                     duration: 2 + Math.random() * 3,
                     delay: Math.random() * 5
                   }}
                   className="absolute w-1 h-1 bg-orange-500 rounded-full"
                   style={{ 
                     bottom: "10%", 
                     left: `${Math.random() * 100}%` 
                   }}
                 />
               ))}
            </div>

            {/* Battle Header */}
            <div className="relative z-10 px-8 pt-12 flex flex-col items-center gap-4">
               <div className="flex items-center gap-3">
                  <div className="h-px w-12 bg-red-900/50" />
                  <span className="text-[10px] font-black text-red-500 tracking-[0.3em] uppercase">БИТВА В ПОДЗЕМЕЛЬЕ</span>
                  <div className="h-px w-12 bg-red-900/50" />
               </div>
               
               <div className="flex flex-col items-center">
                  <motion.div 
                    animate={{ y: [0, -10, 0] }}
                    transition={{ repeat: Infinity, duration: 4, ease: "easeInOut" }}
                    className="relative"
                  >
                     <div className="absolute -inset-8 bg-red-600/10 blur-3xl rounded-full" />
                     <img 
                       src={`https://api.dicebear.com/7.x/bottts/svg?seed=${dungeon.bossName}&backgroundColor=transparent`} 
                       className="w-48 h-48 relative z-10 drop-shadow-[0_0_20px_rgba(239,68,68,0.3)]" 
                       alt="Boss" 
                     />
                  </motion.div>
                  <h2 className="text-3xl font-display font-black text-white mt-4 tracking-tighter drop-shadow-lg">{dungeon.bossName}</h2>
                  <div className="flex items-center gap-2 mt-2 px-4 py-1.5 bg-[#150505] border border-red-500/25 rounded-[4px] animate-danger-pulse">
                     <div className="w-2 h-2 bg-red-500 rounded-full animate-ping" />
                     <span className="text-[10px] font-bold text-red-400 tracking-widest uppercase font-mono">УРОВЕНЬ УГРОЗЫ: {dungeon.difficulty}</span>
                  </div>
               </div>
            </div>

            {/* Timer Center */}
            <div className="flex-1 flex flex-col items-center justify-center relative z-10 px-8">
               <div className="relative flex items-center justify-center">
                  <svg className="w-64 h-64 -rotate-90">
                     <circle 
                        cx="128" cy="128" r="120"
                        className="stroke-white/5 fill-none"
                        strokeWidth="8"
                     />
                     <motion.circle 
                        cx="128" cy="128" r="120"
                        className="stroke-red-600 fill-none"
                        strokeWidth="8"
                        strokeLinecap="round"
                        initial={{ pathLength: 1 }}
                        animate={{ pathLength: dungeon.remainingSeconds / (dungeon.durationMinutes * 60) }}
                        transition={{ duration: 1, ease: "linear" }}
                     />
                  </svg>
                  <div className="absolute flex flex-col items-center">
                     <span 
                       className="font-mono text-[64px] font-bold text-[#FF2020] tracking-tighter"
                       style={{ textShadow: "0 0 20px #FF2020" }}
                     >
                        {Math.floor(dungeon.remainingSeconds / 60)}:{(dungeon.remainingSeconds % 60).toString().padStart(2, '0')}
                     </span>
                     <span className="text-[10px] font-mono font-bold text-[#FF2020]/75 tracking-[0.2em] mt-2 uppercase animate-pulse">ОСТАЛОСЬ СИЛ</span>
                  </div>
               </div>
            </div>

            {/* Battle Controls */}
            <div className="relative z-10 p-8 pt-0 space-y-4">
               {dungeon.remainingSeconds === 0 ? (
                 <motion.button 
                   initial={{ scale: 0.9, opacity: 0 }}
                   animate={{ scale: 1, opacity: 1 }}
                   onClick={() => {
                     const gold = completeDungeon();
                      setRewardShow({
                        show: true,
                        title: `ЗАКРЫТИЕ ВРАТ: ${dungeon.bossName}`,
                        xp: dungeon.durationMinutes * 15,
                        gold: gold,
                        message: "ВЕЛИКИЙ ВОИН! СОЛО ШТУРМ ПОДЗЕМЕЛЬЯ ЗАВЕРШИЛСЯ ПОЛНОЙ ПОБЕДОЙ!",
                      });
                     setOnizukaMessage(`БОСС ПОВЕРЖЕН! ВЫ ПОЛУЧИЛИ ${gold} ЗОЛОТА! НАСТОЯЩИЙ МУЖИК!`);
                     setTimeout(() => setOnizukaMessage(null), 5000);
                     setSelectedQuest(null);
                   }}
                   className="w-full py-6 bg-[#C9A84C] text-[#0A0A0F] font-display font-bold rounded-[2px] shadow-[0_0_30px_rgba(201,168,76,0.5)] text-lg tracking-widest uppercase hover:bg-[#EDE8D8] cursor-pointer border-none"
                 >
                   ПОБЕДИТЬ БОССА
                 </motion.button>
               ) : (
                 <div className="space-y-6">
                    <p className="text-center text-slate-400 text-xs italic px-8">
                      "Не отводи взгляд. Твоя концентрация — твой меч. Если ты уйдешь сейчас, Система заберет часть твоей жизненной силы."
                    </p>
                    <button 
                      onClick={cancelDungeon}
                      className="w-full py-4 text-slate-500 hover:text-rose-500 font-bold text-xs uppercase tracking-widest transition-colors flex items-center justify-center gap-2"
                    >
                      <X className="w-4 h-4" />
                      ОТСТУПИТЬ ( ШТРАФ -10 HP )
                    </button>
                 </div>
               )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dungeon Entry Selection */}
      <AnimatePresence>
        {isDungeonEntryOpen && activeQuest && (
          <Modal onClose={() => setIsDungeonEntryOpen(false)} title="ПОДГОТОВКА К ПОДЗЕМЕЛЬЮ" zIndex={150}>
            <div className="space-y-8">
               <div className="text-center space-y-2">
                  <p className="text-xs text-slate-500 leading-relaxed uppercase tracking-wide">Выберите время фокусировки для зачистки этого этажа. Больше времени — выше награда.</p>
               </div>

               <div className="grid grid-cols-3 gap-3">
                  {[10, 25, 45, 60, 90, 120].map(mins => (
                    <button 
                      key={mins}
                      onClick={() => setDungeonDuration(mins)}
                      className={`py-4 rounded-[2px] border flex flex-col items-center justify-center gap-1 transition-all transition-colors cursor-pointer focus:outline-none ${
                        dungeonDuration === mins 
                          ? 'bg-[#C9A84C]/10 border-[#C9A84C] text-[#C9A84C] shadow-[0_0_10px_rgba(201,168,76,0.3)]' 
                          : 'bg-[#0A0A0F] border-[rgba(201,168,76,0.12)] text-[#6B6580] hover:border-[#C9A84C]/40 hover:text-[#EDE8D8]'
                      }`}
                    >
                       <span className="text-xl font-mono font-black">{mins}</span>
                       <span className="text-[10px] font-mono font-bold uppercase">МИНУТ</span>
                    </button>
                  ))}
               </div>

               <div className="bg-[#0A0A0F] border border-[rgba(201,168,76,0.12)] p-4 rounded-[4px] flex items-center gap-4">
                  <div className="w-10 h-10 bg-[#0A0A0F] border border-[#C9A84C]/25 rounded-[2px] flex items-center justify-center text-[#C9A84C] shrink-0">
                     <Coins className="w-5 h-5 animate-pulse" />
                  </div>
                  <div>
                     <span className="text-[8px] font-bold text-[#6B6580] tracking-widest uppercase block mb-0.5 font-mono">БОНУС ЗА ЗАЧИСТКУ</span>
                     <span className="font-mono text-lg font-bold text-[#C9A84C]">+{dungeonDuration * 5} ЗОЛОТА</span>
                  </div>
               </div>

                     <button 
                       onClick={() => {
                         if (activeQuest) {
                           console.log("[System] Starting dungeon for quest:", activeQuest.id);
                           startDungeon(dungeonDuration, activeQuest.difficulty as any, activeQuest.id);
                           setIsDungeonEntryOpen(false);
                           setSelectedQuest(null); // Close the quest detail modal too
                         }
                       }}
                       className="w-full py-4 bg-[#C9A84C] hover:bg-[#EDE8D8] text-[#0A0A0F] font-display font-medium rounded-[2px] shadow-[0_0_15px_rgba(201,168,76,0.2)] flex items-center justify-center gap-2 tracking-widest uppercase cursor-pointer border-none font-bold"
                     >
                       <Sword className="w-4 h-4 text-[#0A0A0F]" />
                       НАЧАТЬ ЗАЧИСТКУ
                     </button>
            </div>
          </Modal>
        )}
      </AnimatePresence>

      {/* Nav */}
      <nav className="fixed bottom-0 left-0 right-0 max-w-md mx-auto bg-[#0A0A0F] border-t border-[rgba(201,168,76,0.15)] px-6 pt-3 pb-6 flex justify-between items-center z-40 shadow-[0_-4px_25px_rgba(0,0,0,0.6)]">
        {[
          { id: 'quests', symbol: '✦', label: 'КВЕСТЫ' },
          { id: 'status', symbol: '◈', label: 'СТАТУС' },
          { id: 'skills', symbol: '⟁', label: 'НАВЫКИ' },
        ].map((tab) => (
          <button 
            key={tab.id} 
            onClick={() => setActiveTab(tab.id as any)}
            className="flex-1 flex flex-col items-center gap-0.5 transition-all text-center relative focus:outline-none"
          >
            <div 
              className={`text-2xl font-display transition-all duration-300 select-none pb-0.5 ${
                activeTab === tab.id 
                  ? 'text-[#C9A84C] scale-110 drop-shadow-[0_0_8px_#C9A84C]' 
                  : 'text-[#6B6580] hover:text-[#EDE8D8]'
              }`}
              style={activeTab === tab.id ? { textShadow: '0 0 12px #C9A84C', color: '#C9A84C' } : {}}
            >
              {tab.symbol}
            </div>
            <span 
              className={`font-sans text-[10px] tracking-widest font-bold transition-colors ${
                activeTab === tab.id ? 'text-[#C9A84C]' : 'text-[#6B6580]'
              }`}
            >
              {tab.label}
            </span>
          </button>
        ))}
      </nav>

      {/* System Voice Overlays */}
      <div className="fixed top-24 left-6 right-6 z-[120] pointer-events-none space-y-3">
        <AnimatePresence>
          {systemMessages.map((msg) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, x: 20, scale: 0.9 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              className="pointer-events-auto"
            >
              <div 
                className={`p-4 rounded-xl border-2 backdrop-blur-md shadow-2xl relative overflow-hidden group cursor-pointer ${
                  msg.type === 'CRITICAL' ? 'bg-rose-950/80 border-rose-500' :
                  msg.type === 'WARNING' ? 'bg-amber-950/80 border-amber-500' :
                  msg.type === 'SECRET' ? 'bg-indigo-950/80 border-indigo-400' :
                  'bg-slate-900/80 border-blue-400'
                }`}
                onClick={() => clearSystemMessage(msg.id)}
              >
                <div className="absolute inset-0 bg-linear-to-r from-white/5 to-transparent pointer-events-none" />
                <div className="flex items-start gap-3">
                  <div className={`mt-1 h-2 w-2 rounded-full animate-pulse ${
                     msg.type === 'CRITICAL' ? 'bg-rose-500' :
                     msg.type === 'WARNING' ? 'bg-amber-500' :
                     'bg-blue-400'
                  }`} />
                  <div className="flex-1 space-y-1">
                    <div className="flex justify-between items-center">
                      <span className={`text-[9px] font-black tracking-[0.2em] uppercase ${
                        msg.type === 'CRITICAL' ? 'text-rose-400' :
                        msg.type === 'WARNING' ? 'text-amber-400' :
                        'text-blue-400'
                      }`}>
                        [ СИСТЕМА: {msg.type} ]
                      </span>
                      <span className="text-[8px] font-mono text-white/20">
                        {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                    <p className={`text-xs font-bold leading-relaxed ${
                      msg.type === 'CRITICAL' ? 'text-rose-100' : 'text-white'
                    }`}>
                      {msg.content}
                    </p>
                  </div>
                  <X className="w-3 h-3 text-white/30 group-hover:text-white transition-colors" />
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>

      {/* System Consultation Chat Modal */}
      <AnimatePresence>
        {isSystemChatOpen && (
          <Modal onClose={() => setIsSystemChatOpen(false)} title="СИСТЕМНАЯ КОНСУЛЬТАЦИЯ">
            <div className="flex flex-col h-[500px]">
               <div className="flex-1 overflow-y-auto space-y-4 pr-2 scrollbar-thin scrollbar-thumb-slate-200">
                  {systemChatHistory.length === 0 && (
                    <div className="flex flex-col items-center justify-center py-12 text-center space-y-4">
                       <div className="w-16 h-16 bg-slate-900 rounded-2xl flex items-center justify-center shadow-xl">
                          <Brain className="w-8 h-8 text-blue-500" />
                       </div>
                       <div>
                          <h4 className="text-sm font-bold text-slate-800 uppercase tracking-widest mb-1">СВЯЗЬ С СИСТЕМОЙ УСТАНОВЛЕНА</h4>
                          <p className="text-xs text-slate-400 max-w-[200px]">Задайте свой вопрос или запросите отчет о состоянии.</p>
                       </div>
                    </div>
                  )}
                  {systemChatHistory.map((msg, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                    >
                       <div className={`max-w-[85%] p-4 rounded-2xl text-xs font-bold leading-relaxed ${
                         msg.role === 'user' 
                           ? 'bg-blue-500 text-white shadow-lg shadow-blue-500/20' 
                           : 'bg-slate-900 text-slate-100 border border-slate-800 italic'
                       }`}>
                          {msg.role === 'model' && (
                            <span className="text-[8px] font-black tracking-widest text-blue-400 block mb-2 uppercase">[ СИСТЕМА ]</span>
                          )}
                          {msg.content}
                       </div>
                    </motion.div>
                  ))}
                  {isAiLoading && (
                    <motion.div 
                      key="loading"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="flex justify-start"
                    >
                       <div className="bg-slate-900 border border-slate-800 p-4 rounded-2xl animate-pulse flex items-center gap-2">
                          <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce" />
                          <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce [animation-delay:0.2s]" />
                          <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce [animation-delay:0.4s]" />
                       </div>
                    </motion.div>
                  )}
               </div>
               
               <form onSubmit={handleSystemChat} className="mt-6 flex gap-2">
                  <input 
                    value={systemChatInput}
                    onChange={e => setSystemChatInput(e.target.value)}
                    placeholder="Введите запрос..."
                    className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 text-xs font-bold focus:outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-100 transition-all capitalize"
                  />
                  <button 
                    disabled={isAiLoading || !systemChatInput.trim()}
                    className="p-3 bg-slate-900 text-white rounded-xl shadow-lg disabled:opacity-50 hover:bg-slate-800 transition-colors"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
               </form>
            </div>
          </Modal>
        )}
      </AnimatePresence>

      {/* Onizuka Praise Overlay */}
      <AnimatePresence>
        {onizukaMessage && (
          <motion.div 
            initial={{ opacity: 0, y: 50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            className="fixed bottom-24 left-6 right-6 z-[110] max-w-md mx-auto"
          >
             <div className="bg-slate-900 text-white p-5 rounded-2xl shadow-2xl border-2 border-amber-500/50 flex flex-col gap-3 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/10 rounded-full blur-3xl -mr-16 -mt-16" />
                <div className="flex items-center gap-3 relative z-10">
                   <div className="w-10 h-10 rounded-full bg-amber-500 flex items-center justify-center shrink-0 shadow-lg shadow-amber-500/20">
                      <Brain className="w-6 h-6 text-slate-900" />
                   </div>
                   <div className="flex flex-col">
                      <span className="text-[9px] font-black text-amber-500 uppercase tracking-widest">ОДОБРЕНИЕ ОНИДЗУКИ</span>
                      <p className="text-xs font-bold leading-relaxed">{onizukaMessage}</p>
                   </div>
                </div>
                <div className="h-1 bg-amber-500/20 rounded-full overflow-hidden relative z-10">
                   <motion.div 
                     initial={{ width: "100%" }}
                     animate={{ width: 0 }}
                     transition={{ duration: 5, ease: "linear" }}
                     className="h-full bg-amber-500"
                   />
                </div>
             </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modals */}
      <AnimatePresence>
        {/* Quest Detail Modal */}
        {activeQuest && (
          <Modal onClose={() => setSelectedQuest(null)} title={activeQuest.title}>
             <div className="space-y-6">
               <div className="flex justify-between items-center">
                  <span className={`px-3 py-1 rounded-lg text-xs font-black text-white shadow-sm ${RANK_COLORS[activeQuest.difficulty]}`}>RANK {activeQuest.difficulty}</span>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{activeQuest.type === 'periodic' ? 'ПЕРИОДИЧЕСКИЙ' : activeQuest.type === 'composite' ? 'СОСТАВНОЙ' : 'РАЗОВЫЙ'}</span>
               </div>
               {activeQuest.proofPhotos && activeQuest.proofPhotos.length > 0 && (
                 <div className="flex gap-2 overflow-x-auto pb-4 px-1 no-scrollbar border-b border-slate-100">
                   {activeQuest.proofPhotos.map((photo, i) => (
                     <motion.div 
                       key={i} 
                       layoutId={`photo-thumb-${activeQuest.id}-${i}`}
                       className="relative w-20 h-20 shrink-0 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 shadow-sm group"
                     >
                       <img src={photo} className="w-full h-full object-cover" alt={`Proof ${i}`} referrerPolicy="no-referrer" />
                       <button 
                         onClick={(e) => {
                           e.stopPropagation();
                           removeQuestPhoto(activeQuest.id, i);
                         }}
                         className="absolute top-1 right-1 p-1.5 bg-black/50 text-white rounded-lg opacity-0 group-hover:opacity-100 transition-opacity backdrop-blur-sm"
                       >
                         <Trash2 className="w-3 h-3" />
                       </button>
                     </motion.div>
                   ))}
                   {activeQuest.proofPhotos.length < 6 && (
                     <button 
                       onClick={() => fileInputRef.current?.click()}
                       className="w-20 h-20 shrink-0 border-2 border-dashed border-slate-200 rounded-xl flex items-center justify-center text-slate-400 hover:border-blue-300 hover:bg-blue-50 transition-all"
                     >
                       <Plus className="w-6 h-6" />
                     </button>
                   )}
                 </div>
               )}
               {!activeQuest.proofPhotos?.length && (
                 <div className="flex justify-end">
                    <button 
                      onClick={() => fileInputRef.current?.click()}
                      className="flex items-center gap-1.5 text-[9px] font-black text-blue-500 hover:text-blue-600 transition-colors uppercase tracking-widest px-3 py-1.5 bg-blue-50 rounded-lg border border-blue-100"
                    >
                      <Plus className="w-3 h-3" />
                      АРХИВИРОВАТЬ ДОСТИЖЕНИЕ
                    </button>
                 </div>
               )}
               <input 
                 type="file" 
                 ref={fileInputRef} 
                 onChange={handleFileChange} 
                 accept="image/*" 
                 className="hidden" 
               />

               <div className="bg-[#0D1117] border border-white/[0.08] p-4 rounded-md">
                  <div className="flex justify-between items-center mb-2">
                     <span className="text-[9px] font-mono font-bold text-[#94A3B8] uppercase tracking-widest block">ПОДРОБНОСТИ ЖУРНАЛА</span>
                     {!isEditingDesc ? (
                       <button 
                         type="button"
                         onClick={() => {
                           setIsEditingDesc(true);
                           setEditedDescStr(activeQuest.description || '');
                         }}
                         className="text-[9px] font-mono text-[#F59E0B] hover:underline flex items-center gap-1 uppercase tracking-wider cursor-pointer"
                       >
                         <Edit3 className="w-3 h-3" /> Изменить
                       </button>
                     ) : (
                       <div className="flex gap-2">
                         <button 
                           type="button"
                           onClick={() => {
                             updateQuest(activeQuest.id, { description: editedDescStr });
                             setIsEditingDesc(false);
                           }}
                           className="text-[9px] font-mono text-emerald-400 hover:underline uppercase tracking-wider font-bold cursor-pointer"
                         >
                           Сохранить
                         </button>
                         <button 
                           type="button"
                           onClick={() => setIsEditingDesc(false)}
                           className="text-[9px] font-mono text-rose-400 hover:underline uppercase tracking-wider cursor-pointer"
                         >
                           Отмена
                         </button>
                       </div>
                     )}
                  </div>
                  
                  {!isEditingDesc ? (
                    <p className="text-xs text-[#94A3B8] leading-relaxed italic font-mono">"{activeQuest.description}"</p>
                  ) : (
                    <textarea
                      className="w-full bg-[#161D2E] text-white border border-white/20 rounded-md p-2 text-xs font-mono focus:outline-none focus:border-[#F59E0B] resize-none min-h-[70px]"
                      value={editedDescStr}
                      onChange={(e) => setEditedDescStr(e.target.value)}
                      placeholder="Опишите ваши достижения..."
                    />
                  )}
               </div>
               
               <div className="grid grid-cols-3 gap-2">
                  <div className="bg-white border border-slate-200 p-3 rounded-xl">
                     <span className="text-[8px] font-bold text-slate-400 uppercase tracking-widest block mb-1">ОПЫТ</span>
                     <span className="font-display text-sm font-bold text-blue-500">
                       +{(activeQuest.rewardXp * (activeQuest.type === 'periodic' && (activeQuest.streak || 0) > 0 ? 1 + ((activeQuest.streak || 0) * 0.1) : 1)).toFixed(0)}
                     </span>
                  </div>
                  <div className="bg-white border border-slate-200 p-3 rounded-xl relative overflow-hidden">
                     <span className="text-[8px] font-bold text-slate-400 uppercase tracking-widest block mb-1">ЗОЛОТО</span>
                     <span className="font-display text-sm font-bold text-amber-500">
                       +{(activeQuest.rewardGold * (activeQuest.type === 'periodic' && (activeQuest.streak || 0) > 0 ? 1 + ((activeQuest.streak || 0) * 0.1) : 1)).toFixed(0)}
                     </span>
                     {(activeQuest.streak || 0) > 0 && (
                        <div className="absolute top-0 right-0 p-1">
                           <div className="text-[7px] font-black text-orange-500 bg-orange-50 px-1 rounded">
                             x{(1 + (activeQuest.streak || 0) * 0.1).toFixed(1)}
                           </div>
                        </div>
                     )}
                  </div>
                  <div className="bg-rose-50 border border-rose-100 p-3 rounded-xl">
                     <span className="text-[8px] font-bold text-rose-400 uppercase tracking-widest block mb-1">ШТРАФ</span>
                     <span className="font-display text-sm font-bold text-rose-500">-{HEALTH_PENALTY_PER_DIFFICULTY[activeQuest.difficulty as keyof typeof HEALTH_PENALTY_PER_DIFFICULTY] || 5} HP</span>
                   </div>
               </div>

               {activeQuest.type === 'periodic' && (
                 <div className="flex flex-col gap-2 p-4 bg-amber-50 border border-amber-100 rounded-xl">
                    <div className="flex items-center gap-2">
                       <Clock className="w-4 h-4 text-amber-500" />
                       <span className="text-[10px] font-bold text-amber-700 uppercase tracking-widest">{activeQuest.periodicity === 'daily' ? "Ежедневно" : "В определенные дни"}</span>
                    </div>
                    {activeQuest.periodicity === 'custom' && activeQuest.periodicityDays && (
                      <div className="flex gap-1.5 mt-1">
                        {WEEKDAYS.map(day => (
                          <div 
                            key={day.id} 
                            className={`w-6 h-6 rounded flex items-center justify-center text-[8px] font-bold ${activeQuest.periodicityDays?.includes(day.id) ? 'bg-amber-500 text-white shadow-sm' : 'bg-white/50 text-slate-300'}`}
                          >
                            {day.label}
                          </div>
                        ))}
                      </div>
                    )}
                 </div>
               )}

               {activeQuest.subtasks && activeQuest.subtasks.length > 0 && (
                 <div className="space-y-3">
                   <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block">ПОДЗАДАЧИ</span>
                   <div className="space-y-2">
                     {activeQuest.subtasks.map(st => (
                       <div key={st.id} onClick={() => toggleSubTask(activeQuest.id, st.id)} className="flex items-center gap-3 p-3 bg-white border border-slate-200 rounded-lg cursor-pointer hover:border-blue-300 transition-colors">
                         <div className={`w-5 h-5 rounded border-2 transition-all flex items-center justify-center ${st.completed ? 'bg-blue-500 border-blue-500' : 'bg-transparent border-slate-200'}`}>
                           {st.completed && <CheckCircle2 className="w-3.5 h-3.5 text-white" />}
                         </div>
                         <span className={`text-xs font-medium ${st.completed ? 'text-slate-400 line-through' : 'text-slate-700'}`}>{st.title}</span>
                       </div>
                     ))}
                   </div>
                 </div>
               )}

                <div className="pt-4 flex flex-col gap-2">
                  {activeQuest.completed && activeQuest.failed && (
                    <div className="bg-rose-500 text-white p-4 rounded-xl text-center font-display font-bold uppercase tracking-widest text-xs shadow-lg">
                       КВЕСТ ПРОВАЛЕН
                    </div>
                  )}
                  {!activeQuest.completed && (
                    <>
                      <button 
                         onClick={() => {
                           setIsDungeonEntryOpen(true);
                         }} 
                         className="w-full py-4 mb-2 bg-slate-900 text-white font-display font-bold rounded-xl shadow-lg border border-slate-700 flex items-center justify-center gap-3 group active:scale-95 transition-all"
                       >
                         <Castle className="w-5 h-5 text-amber-500 group-hover:scale-110 transition-transform" />
                         ВХОД В ПОДЗЕМЕЛЬЕ
                       </button>
                       <button onClick={() => handleCompleteQuest(activeQuest)} className="w-full py-3 bg-blue-500 text-white font-display font-bold rounded-xl shadow-lg shadow-blue-200 uppercase tracking-[0.2em] transform active:scale-95 transition-all">ВЫПОЛНИТЬ МГНОВЕННО</button>
                      <button onClick={() => { failQuest(activeQuest.id); setSelectedQuest(null); }} className="w-full py-3 bg-rose-50 text-rose-600 border border-rose-100 font-display font-bold rounded-xl uppercase tracking-[0.2em] transform active:scale-95 transition-all">ПРОВАЛЕНО</button>
                    </>
                  )}
                  <button onClick={() => handleEditQuest(activeQuest)} className="w-full py-3 bg-white border border-slate-200 text-slate-600 font-bold rounded-xl uppercase tracking-widest text-xs flex items-center justify-center gap-2 hover:bg-slate-50 transition-all">
                     <Edit3 className="w-4 h-4" />
                     РЕДАКТИРОВАТЬ
                  </button>
                  <button onClick={() => { deleteQuest(activeQuest.id); setSelectedQuest(null); }} className="w-full py-2 text-[10px] text-rose-300 hover:text-rose-500 font-bold uppercase tracking-widest transition-all">УДАЛИТЬ ИЗ ЖУРНАЛА</button>
                </div>
             </div>
          </Modal>
        )}

        {/* Skill Detail Modal */}
        {activeSkill && (
          <Modal onClose={() => setSelectedSkill(null)} title={activeSkill.name}>
             <div className="space-y-6">
                <div className="flex flex-col items-center py-6 relative">
                   {/* Circular Progress Ring */}
                   <div className="relative w-32 h-32 flex items-center justify-center">
                      <svg className="absolute inset-0 w-full h-full -rotate-90">
                         <circle
                           cx="64"
                           cy="64"
                           r="58"
                           className="stroke-slate-100 fill-none"
                           strokeWidth="4"
                         />
                         <motion.circle
                           cx="64"
                           cy="64"
                           r="58"
                           className={`fill-none ${
                               activeSkill.rank === 'SSS' ? 'stroke-blue-400' : 
                               ['S', 'SS'].includes(activeSkill.rank) ? 'stroke-amber-400' : 
                               RANK_COLORS[activeSkill.rank].replace('bg-', 'stroke-')
                           }`}
                           strokeWidth="4"
                           strokeLinecap="round"
                           initial={{ pathLength: 0 }}
                           animate={{ pathLength: (activeSkill.xp / (activeSkill.level * 500)) }}
                           transition={{ duration: 1, ease: "easeOut" }}
                         />
                      </svg>
                      <div className={`w-24 h-24 rounded-3xl flex items-center justify-center bg-slate-900 shadow-xl shadow-blue-200/20 relative z-10 overflow-hidden`}>
                         <div className="absolute inset-0 bg-linear-to-br from-white/10 to-transparent opacity-50" />
                         {React.createElement(ICON_MAP[activeSkill.icon] || Sparkles, { 
                           className: `w-12 h-12 transition-all duration-1000 ${activeSkill.level > 10 ? 'text-amber-400 drop-shadow-[0_0_8px_rgba(251,191,36,0.6)]' : 'text-slate-400'}` 
                         })}
                      </div>
                   </div>
                   
                   <div className="mt-6 text-center">
                      <span className={`px-6 py-2 rounded-full text-sm font-black text-white shadow-sm inline-block ${
                          activeSkill.rank === 'SSS' ? 'bg-slate-900 animate-sss-glow' : RANK_COLORS[activeSkill.rank]
                      }`}>RANK {activeSkill.rank}</span>
                   </div>
                </div>

                <div className="bg-slate-50 border border-slate-200 p-5 rounded-2xl">
                   <div className="flex justify-between items-center mb-4">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">МАТРИЦА РОСТА</span>
                      <span className="text-[10px] font-mono font-bold text-blue-500">POWER_LVL: {activeSkill.level * 12}</span>
                   </div>
                   
                   {/* Growth Matrix Graph */}
                   <div className="flex items-end gap-1.5 h-16 px-1 mb-4">
                      {[...Array(12)].map((_, i) => {
                        const threshold = (i + 1) * 8; // Arbitrary tier breaks
                        const isActive = activeSkill.level >= threshold;
                        return (
                          <motion.div 
                            key={i}
                            initial={{ height: 0 }}
                            animate={{ height: `${20 + (i * 7)}%` }}
                            className={`flex-1 rounded-t-sm transition-colors duration-1000 ${
                                isActive ? (
                                    activeSkill.rank === 'SSS' ? 'bg-blue-400 shadow-[0_0_8px_rgba(96,165,250,0.5)]' :
                                    ['S', 'SS'].includes(activeSkill.rank) ? 'bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.5)]' :
                                    RANK_COLORS[activeSkill.rank]
                                ) : 'bg-slate-200 opacity-30'
                            }`}
                          />
                        );
                      })}
                   </div>

                   <div className="flex justify-between items-center mb-1 mt-4">
                       <span className="text-[10px] font-mono font-bold text-[#94A3B8] uppercase tracking-widest block font-mono">ТАИНСТВО НАВЫКА</span>
                       {!isEditingSkillDesc ? (
                         <button 
                           type="button"
                           onClick={() => {
                             setIsEditingSkillDesc(true);
                             setEditedSkillDescStr(activeSkill.description || '');
                           }}
                           className="text-[9px] font-mono text-[#F59E0B] hover:underline flex items-center gap-1 uppercase tracking-wider cursor-pointer font-bold"
                         >
                           <Edit3 className="w-3 h-3" /> Изменить
                         </button>
                       ) : (
                         <div className="flex gap-2">
                           <button 
                             type="button"
                             onClick={() => {
                               updateSkill(activeSkill.id, { description: editedSkillDescStr });
                               setIsEditingSkillDesc(false);
                             }}
                             className="text-[9px] font-mono text-emerald-400 hover:underline uppercase tracking-wider font-bold cursor-pointer"
                           >
                             Сохранить
                           </button>
                           <button 
                             type="button"
                             onClick={() => setIsEditingSkillDesc(false)}
                             className="text-[9px] font-mono text-rose-400 hover:underline uppercase tracking-wider cursor-pointer"
                           >
                             Отмена
                           </button>
                         </div>
                       )}
                    </div>
                   {!isEditingSkillDesc ? (
                      <p className="text-xs text-[#94A3B8] leading-relaxed italic font-mono bg-[#0D1117] p-3 border border-white/5 rounded-md">"{activeSkill.description || 'Описание скрыто туманом войны...'}"</p>
                    ) : (
                      <textarea
                        className="w-full bg-[#0D1117] text-white border border-white/20 rounded-md p-2 text-xs font-mono focus:outline-none focus:border-[#F59E0B] resize-none min-h-[70px]"
                        value={editedSkillDescStr}
                        onChange={(e) => setEditedSkillDescStr(e.target.value)}
                        placeholder="Опишите таинство и эффекты пробужденного навыка..."
                      />
                    )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                   <div className="bg-white border border-slate-200 p-4 rounded-2xl relative overflow-hidden group">
                      <div className="absolute top-0 right-0 p-2 opacity-5">
                         <Trophy className="w-8 h-8" />
                      </div>
                      <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block mb-1">УРОВЕНЬ ПАРАМЕТРА</span>
                      <span className="font-display text-2xl font-bold text-slate-900">{activeSkill.level}</span>
                   </div>
                   <div className="bg-white border border-slate-200 p-4 rounded-2xl relative overflow-hidden group">
                      <div className="absolute top-0 right-0 p-2 opacity-5">
                         <Zap className="w-8 h-8" />
                      </div>
                      <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest block mb-1">ПРОГРЕСС</span>
                      <span className="font-display text-2xl font-bold text-blue-600">{Math.round((activeSkill.xp / (activeSkill.level * 500)) * 100)}%</span>
                   </div>
                </div>
                <div className="pt-4 flex flex-col gap-2">
                   <button onClick={() => handleEditSkill(activeSkill)} className="w-full py-3 bg-white border border-slate-200 text-slate-600 font-bold rounded-xl uppercase tracking-widest text-xs flex items-center justify-center gap-2 hover:bg-slate-50 transition-all">
                      <Edit3 className="w-4 h-4" />
                      РЕДАКТИРОВАТЬ
                   </button>
                   <button onClick={() => { deleteSkill(activeSkill.id); setSelectedSkill(null); }} className="w-full py-3 text-xs text-rose-400 hover:text-rose-600 font-bold uppercase tracking-widest border border-rose-100 rounded-xl hover:bg-rose-50 transition-all">ОТКАЗАТЬСЯ ОТ ПОЗНАНИЯ</button>
                </div>
             </div>
          </Modal>
        )}

        {/* Add/Edit Quest Modal */}
        {isAddQuestOpen && (
          <Modal onClose={() => { setIsAddQuestOpen(false); setIsEditingQuest(false); setEditingQuestId(null); setNewQuest({ title: '', description: '', difficulty: 'E', type: 'one-time', periodicity: 'daily', periodicityDays: [0, 1, 2, 3, 4, 5, 6], skillIds: [], subtasks: [], isMain: false, imageUrl: '' }); }} title={isEditingQuest ? "РЕДАКТИРОВАТЬ КОНТРАКТ" : "НОВЫЙ КОНТРАКТ"}>
             <form onSubmit={handleAddQuest} className="space-y-6">
                <div className="space-y-2">
                   <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">НАЗВАНИЕ</label>
                   <input required value={newQuest.title} onChange={e => setNewQuest({...newQuest, title: e.target.value})} className="system-input" placeholder="Введите название..." />
                </div>
                <div className="space-y-2">
                   <div className="flex justify-between items-end">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">ОПИСАНИЕ</label>
                      <button 
                        type="button" 
                        disabled={isAiLoading || !newQuest.title}
                        onClick={handleAiQuestDesc}
                        className="text-[9px] font-bold text-blue-500 hover:text-blue-600 disabled:opacity-50 flex items-center gap-1 uppercase tracking-wider"
                      >
                        {isAiLoading ? <Sparkles className="w-2.5 h-2.5 animate-pulse" /> : <Sparkles className="w-2.5 h-2.5" />}
                        Генерация описания
                      </button>
                   </div>
                   <textarea value={newQuest.description} onChange={e => setNewQuest({...newQuest, description: e.target.value})} className="system-input min-h-[80px] resize-none" placeholder="Детали контракта..." />
                </div>
                <div className="grid grid-cols-2 gap-4">
                   <div className="space-y-2">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">РАНГ</label>
                      <select value={newQuest.difficulty} onChange={e => setNewQuest({...newQuest, difficulty: e.target.value as any})} className="system-input">
                         {['E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'].map(r => <option key={r} value={r}>{r}</option>)}
                      </select>
                   </div>
                   <div className="space-y-2">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">ТИП</label>
                      <select value={newQuest.type} onChange={e => setNewQuest({...newQuest, type: e.target.value as any})} className="system-input">
                         <option value="one-time">Разовый</option>
                         <option value="periodic">Периодический</option>
                         <option value="composite">Составной</option>
                      </select>
                   </div>
                </div>
                {newQuest.type === 'periodic' && (
                   <div className="space-y-4 pt-2">
                      <div className="space-y-2">
                        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">ПЕРИОДИЧНОСТЬ</label>
                        <div className="grid grid-cols-2 gap-2">
                           <button 
                             type="button" 
                             onClick={() => setNewQuest({...newQuest, periodicity: 'daily', periodicityDays: [0, 1, 2, 3, 4, 5, 6]})}
                             className={`py-2 px-3 rounded-lg border text-[10px] font-bold transition-all ${newQuest.periodicity === 'daily' ? 'bg-blue-500 border-blue-500 text-white' : 'bg-white border-slate-200 text-slate-400'}`}
                           >
                             ЕЖЕДНЕВНО
                           </button>
                           <button 
                             type="button" 
                             onClick={() => setNewQuest({...newQuest, periodicity: 'custom'})}
                             className={`py-2 px-3 rounded-lg border text-[10px] font-bold transition-all ${newQuest.periodicity === 'custom' ? 'bg-blue-500 border-blue-500 text-white' : 'bg-white border-slate-200 text-slate-400'}`}
                           >
                             ВЫБРАТЬ ДНИ
                           </button>
                        </div>
                      </div>

                      {newQuest.periodicity === 'custom' && (
                        <div className="space-y-2">
                           <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">ДНИ НЕДЕЛИ</label>
                           <div className="flex flex-wrap gap-2">
                              {WEEKDAYS.map(day => (
                                <button 
                                  key={day.id}
                                  type="button"
                                  onClick={() => {
                                    const days = newQuest.periodicityDays.includes(day.id)
                                      ? newQuest.periodicityDays.filter(d => d !== day.id)
                                      : [...newQuest.periodicityDays, day.id];
                                    setNewQuest({ ...newQuest, periodicityDays: days });
                                  }}
                                  className={`w-9 h-9 rounded-lg border text-[10px] font-bold transition-all flex items-center justify-center ${newQuest.periodicityDays.includes(day.id) ? 'bg-slate-900 border-slate-900 text-white animate-jello' : 'bg-white border-slate-200 text-slate-400'}`}
                                >
                                  {day.label}
                                </button>
                              ))}
                           </div>
                        </div>
                      )}
                   </div>
                )}
                {newQuest.type === 'composite' && (
                   <div className="space-y-2">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">ПОДЗАДАЧИ (через запятую)</label>
                      <input value={newQuest.subtasks.join(',')} onChange={e => setNewQuest({...newQuest, subtasks: e.target.value.split(',').filter(s => s.trim())})} className="system-input" placeholder="Задача 1, Задача 2..." />
                   </div>
                )}
                <div className="space-y-2">
                   <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">СВЯЗАННЫЕ НАВЫКИ</label>
                   <div className="flex flex-wrap gap-2">
                      {skills.map(s => (
                        <button 
                          key={s.id} 
                          type="button"
                          onClick={() => setNewQuest(prev => ({ ...prev, skillIds: prev.skillIds.includes(s.id) ? prev.skillIds.filter(id => id !== s.id) : [...prev.skillIds, s.id] }))}
                          className={`px-3 py-1 rounded-lg border text-[10px] font-bold transition-all ${newQuest.skillIds.includes(s.id) ? 'bg-blue-500 border-blue-500 text-white' : 'bg-white border-slate-200 text-slate-400'}`}
                        >
                          {s.name}
                        </button>
                      ))}
                   </div>
                </div>
                <div className="space-y-2">
                   <div className="flex justify-between items-end">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">ИЗОБРАЖЕНИЕ (URL)</label>
                      <button 
                        type="button" 
                        disabled={isAiLoading || !newQuest.title}
                        onClick={handleAiQuestImage}
                        className="text-[9px] font-bold text-blue-500 hover:text-blue-600 disabled:opacity-50 flex items-center gap-1 uppercase tracking-wider"
                      >
                        {isAiLoading ? <Sparkles className="w-2.5 h-2.5 animate-pulse" /> : <Sparkles className="w-2.5 h-2.5" />}
                        Сила Визуализации
                      </button>
                   </div>
                   <input value={newQuest.imageUrl} onChange={e => setNewQuest({...newQuest, imageUrl: e.target.value})} className="system-input" placeholder="https://..." />
                </div>
                <label className="flex items-center gap-3 p-4 bg-[#1A2235] border border-white/[0.08] rounded-md cursor-pointer select-none">
                   <input type="checkbox" checked={newQuest.isMain} onChange={e => setNewQuest({...newQuest, isMain: e.target.checked})} className="w-5 h-5 bg-[#0D1117] border border-white/[0.08] text-[#F59E0B] focus:ring-0 focus:ring-offset-0 rounded-md cursor-pointer accent-[#F59E0B]" />
                   <span className="text-xs font-mono font-bold text-[#F8FAFC] uppercase tracking-widest">[ ГЛАВНАЯ ЗАДАЧА ]</span>
                </label>
                <button 
                  type="submit" 
                  disabled={isAiLoading}
                  className="w-full py-4 bg-slate-900 text-white font-display font-bold rounded-2xl shadow-xl uppercase tracking-widest active:scale-95 transition-all flex items-center justify-center gap-2"
                >
                  {isAiLoading ? (
                    <>
                      <Sparkles className="w-5 h-5 animate-spin" />
                      ПРОБУЖДЕНИЕ СУТИ...
                    </>
                  ) : (
                    isEditingQuest ? "ОБНОВИТЬ КОНТРАКТ" : "ПРИНЯТЬ КОНТРАКТ"
                  )}
                </button>
             </form>
          </Modal>
        )}

        {/* Add Skill Modal */}
        {isAddSkillOpen && (
          <Modal onClose={() => { setIsAddSkillOpen(false); setIsEditingSkill(false); setEditingSkillId(null); setNewSkill({ name: '', description: '', rank: 'E', icon: 'Sparkles', parentId: '' }); }} title={isEditingSkill ? "РЕДАКТИРОВАТЬ НАВЫК" : "ПРОБУЖДЕНИЕ НАВЫКА"}>
             <form onSubmit={handleAddSkill} className="space-y-6">
                <div className="space-y-2">
                   <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">НАЗВАНИЕ</label>
                   <input required value={newSkill.name} onChange={e => setNewSkill({...newSkill, name: e.target.value})} className="system-input" placeholder="Название навыка..." />
                </div>
                <div className="space-y-2">
                   <div className="flex justify-between items-end">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">ОПИСАНИЕ</label>
                      <button 
                        type="button" 
                        disabled={isAiLoading || !newSkill.name}
                        onClick={handleAiSkillDesc}
                        className="text-[9px] font-bold text-blue-500 hover:text-blue-600 disabled:opacity-50 flex items-center gap-1 uppercase tracking-wider"
                      >
                        {isAiLoading ? <Sparkles className="w-2.5 h-2.5 animate-pulse" /> : <Sparkles className="w-2.5 h-2.5" />}
                        Магия Системы
                      </button>
                   </div>
                   <textarea value={newSkill.description} onChange={e => setNewSkill({...newSkill, description: e.target.value})} className="system-input min-h-[80px] resize-none" placeholder="Суть навыка..." />
                </div>
                 <div className="space-y-2">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">РАНГ</label>
                    <div className="grid grid-cols-4 gap-2">
                      {['E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'].map(r => (
                        <button 
                          key={r} 
                          type="button" 
                          onClick={() => setNewSkill({...newSkill, rank: r as any})} 
                          className={`py-2 rounded-lg border text-[10px] font-bold font-mono transition-all ${
                            newSkill.rank === r 
                              ? (r === 'SSS' ? 'bg-slate-900 border-slate-900 text-white shadow-lg animate-sss-glow' : `${RANK_COLORS[r]} border-transparent text-white shadow-md`)
                              : 'bg-white border-slate-200 text-slate-400 hover:border-slate-300'
                          }`}
                        >
                          {r}
                        </button>
                      ))}
                    </div>
                 </div>
                 <div className="space-y-2">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">РОДИТЕЛЬСКИЙ НАВЫК</label>
                    <select value={newSkill.parentId} onChange={e => setNewSkill({...newSkill, parentId: e.target.value})} className="system-input">
                       <option value="">Без родителя (Базовый)</option>
                       {skills.map(s => (
                         <option key={s.id} value={s.id}>{s.name} (RANK {s.rank})</option>
                       ))}
                    </select>
                 </div>
                <div className="space-y-2">
                   <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">ВЫБЕРИТЕ СИМВОЛ</label>
                   <div className="grid grid-cols-5 gap-2">
                     {Object.entries(ICON_MAP).map(([name, Icon]) => (
                       <button key={name} type="button" onClick={() => setNewSkill({...newSkill, icon: name})} className={`p-3 rounded-lg border flex items-center justify-center transition-all ${newSkill.icon === name ? 'bg-amber-50 border-amber-200 text-amber-500 shadow-sm' : 'bg-white border-slate-200 text-slate-400'}`}>
                          <Icon className="w-5 h-5" />
                       </button>
                     ))}
                   </div>
                </div>
                <button type="submit" className="w-full py-4 bg-slate-900 text-white font-display font-bold rounded-2xl shadow-xl uppercase tracking-widest active:scale-95 transition-all">
                  {isEditingSkill ? "ОБНОВИТЬ" : "ВОПЛОТИТЬ"}
                </button>
             </form>
          </Modal>
        )}

        {/* Settings Modal */}
        {isSettingsOpen && (
          <Modal onClose={() => setIsSettingsOpen(false)} title="НАСТРОЙКИ ПРОФИЛЯ">
             <div className="space-y-6">
                <div className="space-y-2">
                   <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">ИМЯ ГЕРОЯ</label>
                   <input value={editProfile.name} onChange={e => setEditProfile({...editProfile, name: e.target.value})} className="system-input" />
                </div>
                <div className="space-y-2">
                   <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">БАЛАНС МОНЕТ</label>
                   <input type="number" value={editProfile.gold} onChange={e => setEditProfile({...editProfile, gold: parseInt(e.target.value) || 0})} className="system-input" />
                </div>
                <div className="space-y-2">
                   <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">СТАТУС (ЗВАНИЕ)</label>
                   <input value={editProfile.status} onChange={e => setEditProfile({...editProfile, status: e.target.value})} className="system-input" />
                </div>
                <div className="space-y-2">
                   <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">ОБЛИК (URL)</label>
                   <input value={stats.avatarUrl || ''} onChange={e => updateStats({ avatarUrl: e.target.value })} className="system-input" placeholder="https://..." />
                </div>
                
                <div className="pt-4 border-t border-slate-200 space-y-3">
                   <div className="flex items-center justify-between">
                      <div className="space-y-0.5">
                         <div className="text-[10px] font-bold text-slate-800 uppercase tracking-widest">УВЕДОМЛЕНИЯ</div>
                         <p className="text-[10px] text-slate-400">Получать оповещения о квестах</p>
                      </div>
                      <button 
                        onClick={handleRequestNotifications}
                        disabled={hasNotificationPermission}
                        className={`px-4 py-2 rounded-xl text-[10px] font-bold tracking-widest transition-all ${
                          hasNotificationPermission 
                            ? 'bg-green-100 text-green-600 cursor-default' 
                            : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                        }`}
                      >
                        {hasNotificationPermission ? 'ВКЛЮЧЕНО' : 'ВКЛЮЧИТЬ'}
                      </button>
                   </div>
                </div>

             <div className="space-y-4 pt-4 border-t border-slate-100 mb-6">
                <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">ТЕХНИЧЕСКИЙ ОТДЕЛ</h4>
                <div className="grid grid-cols-2 gap-2">
                  <button 
                    onClick={() => {
                      setTriggerSuddenQuest();
                      setIsSettingsOpen(false);
                    }}
                    className="py-3 px-4 bg-amber-50 text-amber-600 rounded-xl text-[10px] font-bold uppercase tracking-widest hover:bg-amber-100 transition-colors border border-amber-100 text-center"
                  >
                    Событие
                  </button>
                  <button 
                    onClick={() => {
                      startDungeon(1, 'E');
                      setIsSettingsOpen(false);
                    }}
                    className="py-3 px-4 bg-slate-50 text-slate-600 rounded-xl text-[10px] font-bold uppercase tracking-widest hover:bg-slate-100 transition-colors border border-slate-100 text-center"
                  >
                    Подземелье
                  </button>
                </div>
             </div>

                 <button onClick={handleSaveProfile} className="w-full py-4 bg-blue-500 text-white font-display font-bold rounded-2xl shadow-xl uppercase tracking-widest active:scale-95 transition-all">СОХРАНИТЬ</button>
              </div>
           </Modal>
         )}
 
         {/* Job Change Modal */}
         {isJobChangeOpen && (
           <Modal onClose={() => {}} title="ЭВОЛЮЦИЯ ПРОФЕССИИ">
              <div className="space-y-6">
                 <div className="bg-slate-900 text-white p-6 rounded-2xl relative overflow-hidden border border-amber-500/30">
                    <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500 rounded-full blur-3xl opacity-20 -mr-12 -mt-12" />
                    <div className="relative z-10">
                       <h4 className="font-display text-xl font-bold mb-2">ПОЗДРАВЛЯЕМ!</h4>
                       <p className="text-xs text-slate-400 leading-relaxed">
                          Вы достигли 10 уровня. Ваша база данных обновлена. Пора выбрать путь дальнейшей специализации. Текущий статус <span className="text-amber-400 font-bold">СТАЖЕР</span> будет аннулирован.
                       </p>
                    </div>
                 </div>
 
                 <div className="space-y-4">
                    {[
                      { 
                        id: 'discipline-master', 
                        name: 'МАСТЕР ДИСЦИПЛИНЫ', 
                        desc: 'Специализация на привычках, спорте и самоконтроле. Ваша воля становится стальной.',
                        icon: Activity,
                        color: 'text-orange-500',
                        bg: 'bg-orange-50',
                        borderColor: 'hover:border-orange-500'
                      },
                      { 
                        id: 'knowledge-architect', 
                        name: 'АРХИТЕКТОР ЗНАНИЙ', 
                        desc: 'Специализация на обучении, кодинге и аналитике. Информация — ваше главное оружие.',
                        icon: Brain,
                        color: 'text-blue-500',
                        bg: 'bg-blue-50',
                        borderColor: 'hover:border-blue-500'
                      },
                      { 
                        id: 'life-strategist', 
                        name: 'СТРАТЕГ ЖИЗНИ', 
                        desc: 'Сбалансированный путь: социальные навыки, планирование и лидерство.',
                        icon: Wind,
                        color: 'text-purple-500',
                        bg: 'bg-purple-50',
                        borderColor: 'hover:border-purple-500'
                      }
                    ].map(prof => (
                     <motion.div 
                        key={prof.id}
                        whileHover={{ scale: 1.02 }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => handleJobChange(prof.name)}
                        className={`p-4 rounded-2xl border border-slate-200 cursor-pointer bg-white transition-all flex gap-4 items-start ${prof.borderColor}`}
                     >
                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${prof.bg} ${prof.color}`}>
                           <prof.icon className="w-6 h-6" />
                        </div>
                        <div>
                           <h5 className="font-display font-bold text-slate-800">{prof.name}</h5>
                           <p className="text-[10px] text-slate-500 leading-normal mt-1">{prof.desc}</p>
                        </div>
                     </motion.div>
                   ))}
                </div>
             </div>
          </Modal>
        )}
      </AnimatePresence>

      {/* FULLSCREEN REWARD SCREEN (Квест выполнен) */}
      <AnimatePresence>
        {rewardShow && rewardShow.show && (
          <motion.div 
            initial={{ opacity: 0 }} 
            animate={{ opacity: 1 }} 
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[500] bg-[#0D1117]/95 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center"
          >
            {/* Animated Light Flash or particles behind */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[350px] h-[350px] bg-[#F59E0B]/10 rounded-full blur-[80px] animate-pulse" />
              {[...Array(12)].map((_, i) => (
                <motion.div
                  key={i}
                  initial={{ y: "110%", opacity: 0, scale: 0.5 }}
                  animate={{ 
                    y: "-10%", 
                    x: ["0%", (Math.random() - 0.5) * 30 + "%"], 
                    opacity: [0, 0.8, 0],
                    scale: [0.5, 1.2, 0.5] 
                  }}
                  transition={{ 
                    duration: 3 + Math.random() * 2, 
                    repeat: Infinity,
                    delay: Math.random() * 1.5
                  }}
                  className="absolute w-1.5 h-1.5 bg-[#F59E0B] rounded-full shadow-[0_0_8px_#F59E0B]"
                  style={{ left: `${Math.random() * 100}%` }}
                />
              ))}
            </div>

            <div className="relative z-10 w-full max-w-sm space-y-6 p-6 bg-[#161D2E] border border-white/[0.08] rounded-md shadow-2xl overflow-hidden">
               {/* Accent gold top glow bar */}
               <div className="absolute top-0 inset-x-0 h-1 bg-[#F59E0B] shadow-[0_0_15px_#F59E0B]" />

               <div className="space-y-2">
                 <span className="text-[10px] font-mono font-black text-[#F59E0B] tracking-[0.3em] uppercase block">СИСТЕМНОЕ УВЕДОМЛЕНИЕ</span>
                 <h2 className="text-xl font-mono uppercase font-black text-white leading-tight break-words px-2">{rewardShow.title}</h2>
                 <p className="text-[11px] font-mono font-bold text-[#F59E0B] tracking-wider uppercase">КВЕСТ ВЫПОЛНЕН</p>
               </div>

               <div className="border-y border-white/[0.05] py-4 my-2 flex justify-around items-center gap-4">
                 <div className="flex flex-col items-center space-y-1">
                   <div className="w-10 h-10 rounded-md bg-[#3B82F6]/10 text-[#3B82F6] flex items-center justify-center border border-[#3B82F6]/20">
                     <Activity className="w-5 h-5" />
                   </div>
                   <span className="text-[8px] font-mono text-[#94A3B8] uppercase tracking-wider">ОПЫТ</span>
                   <span className="text-base font-mono font-black text-[#3B82F6]">+{rewardShow.xp} XP</span>
                 </div>

                 <div className="flex flex-col items-center space-y-1">
                   <div className="w-10 h-10 rounded-md bg-[#F59E0B]/10 text-[#F59E0B] flex items-center justify-center border border-[#F59E0B]/20">
                     <Coins className="w-5 h-5 animate-pulse" />
                   </div>
                   <span className="text-[8px] font-mono text-[#94A3B8] uppercase tracking-wider">ЗОЛОТО</span>
                   <span className="text-base font-mono font-black text-[#F59E0B]">+{rewardShow.gold} G</span>
                 </div>
               </div>

               {rewardShow.message && (
                 <div className="p-4 bg-[#0D1117] border border-white/5 rounded-md italic">
                    <span className="text-[8px] font-mono font-black text-[#3B82F6] tracking-widest block mb-1 text-left uppercase">[ СВЯЗЬ С СИСТЕМОЙ ]</span>
                    <p className="text-xs text-[#94A3B8] leading-normal text-left">"{rewardShow.message}"</p>
                 </div>
               )}

               <button
                 onClick={() => setRewardShow(null)}
                 className="w-full py-3 bg-[#F59E0B] text-[#0F1623] font-mono font-black rounded-md text-xs uppercase tracking-widest hover:bg-[#F59E0B]/90 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer shadow-[0_0_15px_rgba(245,158,11,0.25)]"
               >
                 ПРОДОЛЖИТЬ
               </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Modal({ children, onClose, title, zIndex = 100 }: { children: React.ReactNode, onClose: () => void, title: string, zIndex?: number }) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ zIndex }} className="fixed inset-0 flex items-end sm:items-center justify-center p-0 sm:p-4">
       <div className="absolute inset-0 bg-[#0A0A0F]/85 backdrop-blur-md" onClick={onClose} />
       <motion.div 
         initial={{ y: "100%" }} 
         animate={{ y: 0 }} 
         exit={{ y: "100%" }} 
         transition={{ type: 'spring', damping: 25, stiffness: 300 }}
         className="relative w-full max-w-md bg-[#12111A] border border-[rgba(201,168,76,0.18)] rounded-t-[4px] sm:rounded-[4px] shadow-2xl overflow-hidden max-h-[95vh] flex flex-col text-[#EDE8D8]"
       >
          <div className="px-6 pt-5 pb-4 flex justify-between items-center border-b border-[rgba(201,168,76,0.12)] bg-[#0A0A0F]/30">
             <h3 className="font-display text-sm font-bold text-[#EDE8D8] uppercase tracking-wider">{title}</h3>
             <button onClick={onClose} className="p-1.5 bg-[#0A0A0F] text-[#6B6580] border border-[rgba(201,168,76,0.12)] rounded-[2px] hover:bg-white/5 hover:text-[#EDE8D8] transition-colors cursor-pointer">
                <X className="w-3.5 h-3.5" />
             </button>
          </div>
          <div className="p-6 overflow-y-auto">
             {children}
          </div>
       </motion.div>
    </motion.div>
  );
}
