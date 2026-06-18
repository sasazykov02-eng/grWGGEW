import React, { useState, useEffect, useCallback } from 'react';
import { UserStats, Skill, Quest, DungeonSession, SuddenQuest, SystemMessage } from '../types';
import { INITIAL_SKILLS, XP_PER_DIFFICULTY, GOLD_PER_DIFFICULTY, HEALTH_PENALTY_PER_DIFFICULTY, SUDDEN_QUEST_POOL } from '../constants';
import { showNotification, playNotificationSound } from '../services/notificationService';
import { generateSystemCommentary } from '../services/geminiService';

export function useRPG() {
  const [stats, setStats] = useState<UserStats>(() => {
    const saved = localStorage.getItem('system_stats');
    if (!saved) return {
      name: 'Новый Пользователь',
      level: 1,
      xp: 0,
      maxXp: 1000,
      gold: 0,
      health: 100,
      maxHealth: 100,
      rank: 'E',
      profession: 'СТАЖЕР',
      professionTier: 0,
      status: 'АКТИВЕН',
      avatarUrl: ''
    };
    try {
      const parsed = JSON.parse(saved);
      return {
        professionTier: 0, // Default for backward compatibility
        ...parsed
      };
    } catch {
      return {
        name: 'Новый Пользователь',
        level: 1,
        xp: 0,
        maxXp: 1000,
        gold: 0,
        health: 100,
        maxHealth: 100,
        rank: 'E',
        profession: 'СТАЖЕР',
        professionTier: 0,
        status: 'АКТИВЕН',
        avatarUrl: ''
      };
    }
  });

  const [skills, setSkills] = useState<Skill[]>(() => {
    const saved = localStorage.getItem('system_skills');
    const unwantedIds = ['str', 'agi', 'int', 'sta', 'sword', 'stealth', 'coding', 'react'];
    
    if (!saved) return INITIAL_SKILLS;
    try {
      const parsed = JSON.parse(saved);
      // Filter out unwanted old skills
      const filtered = parsed.filter((s: Skill) => !unwantedIds.includes(s.id));
      
      // Ensure base skills exist (though INITIAL_SKILLS is now empty)
      const combined = [...filtered];
      INITIAL_SKILLS.forEach(base => {
        if (!combined.find(s => s.id === base.id)) {
          combined.push(base);
        }
      });
      return combined;
    } catch {
      return INITIAL_SKILLS;
    }
  });

  const [quests, setQuests] = useState<Quest[]>(() => {
    const saved = localStorage.getItem('system_quests');
    if (!saved) return [
      {
        id: 'daily-training',
        title: 'ЕЖЕДНЕВНАЯ ТРЕНИРОВКА',
        description: 'Обязательный квест для поддержания формы. Пропустишь — получишь штраф Системы.',
        difficulty: 'C',
        rewardXp: 500,
        rewardGold: 100,
        type: 'periodic',
        periodicity: 'daily',
        periodicityDays: [0, 1, 2, 3, 4, 5, 6],
        completed: false,
        createdAt: new Date().toISOString(),
        lastResetDate: new Date().toISOString().split('T')[0],
        isMain: true,
        subtasks: [
          { id: 'dt-1', title: '100 отжиманий', completed: false },
          { id: 'dt-2', title: '100 приседаний', completed: false },
          { id: 'dt-3', title: '100 пресс', completed: false },
          { id: 'dt-4', title: '10км бег', completed: false }
        ],
        skillIds: []
      }
    ];
    try {
      return JSON.parse(saved);
    } catch {
      return [];
    }
  });

  const [dungeon, setDungeon] = useState<DungeonSession | null>(() => {
    const saved = localStorage.getItem('system_dungeon');
    if (!saved || saved === 'null') return null;
    try {
      const parsed = JSON.parse(saved);
      if (!parsed) return null;
      // If dungeon was active, check if it already expired
      if (parsed.isActive && parsed.remainingSeconds > 0) {
          const lastUpdate = parseInt(localStorage.getItem('system_dungeon_last_tick') || Date.now().toString());
          const driftedSeconds = Math.floor((Date.now() - lastUpdate) / 1000);
          return {
              ...parsed,
              remainingSeconds: Math.max(0, parsed.remainingSeconds - driftedSeconds)
          };
      }
      return parsed;
    } catch {
      return null;
    }
  });

  const [suddenQuest, setSuddenQuest] = useState<SuddenQuest | null>(() => {
    const saved = localStorage.getItem('system_sudden_quest');
    if (!saved || saved === 'null') return null;
    try {
      const parsed = JSON.parse(saved);
      if (!parsed) return null;
      if (parsed.isActive && parsed.remainingSeconds > 0) {
          const lastUpdate = parseInt(localStorage.getItem('system_sudden_last_tick') || Date.now().toString());
          const driftedSeconds = Math.floor((Date.now() - lastUpdate) / 1000);
          return {
              ...parsed,
              remainingSeconds: Math.max(0, parsed.remainingSeconds - driftedSeconds)
          };
      }
      return parsed;
    } catch {
      return null;
    }
  });
  const [systemMessages, setSystemMessages] = useState<SystemMessage[]>(() => {
    const saved = localStorage.getItem('system_messages');
    return saved ? JSON.parse(saved) : [];
  });

  useEffect(() => {
    localStorage.setItem('system_messages', JSON.stringify(systemMessages));
  }, [systemMessages]);

  // Check and reset periodic quests + System Inactivity Logic
  useEffect(() => {
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];
    const currentDay = today.getDay();

    const lastSeenStr = localStorage.getItem('system_last_seen');
    const now = Date.now();
    const lastSeen = lastSeenStr ? parseInt(lastSeenStr) : now;
    const hoursSinceLastSeen = (now - lastSeen) / (1000 * 60 * 60);

    // Initial greeting if it's a new session or first visit
    if (!lastSeenStr || (now - lastSeen) > 30 * 60 * 1000) {
      const statsContext = `Уровень: ${stats.level}, Статус: ${stats.rank}, Класс: ${stats.profession || 'не определен'}`;
      generateSystemCommentary(`Игрок вошел в систему. Текущие данные: ${statsContext}`)
        .then(text => addSystemMessage('INFO', text))
        .catch(err => console.error("Initial System Commentary Error:", err));
    }

    if (hoursSinceLastSeen > 24) {
      // Trigger System warning
      generateSystemCommentary(`Игрок отсутствовал ${Math.floor(hoursSinceLastSeen)} часов. Он пропускает тренировки.`)
        .then(text => addSystemMessage('WARNING', text))
        .catch(err => console.error("System Warning Error:", err));
    } else if (hoursSinceLastSeen > 1) {
      // Periodic praise if they are doing well
      const completedToday = quests.filter(q => q.completed && q.lastResetDate === todayStr).length;
      if (completedToday > 3) {
        generateSystemCommentary(`Игрок сегодня очень активен, выполнил ${completedToday} квестов.`)
          .then(text => addSystemMessage('INFO', text))
          .catch(err => console.error("Periodic Praise Error:", err));
      }
    }

    localStorage.setItem('system_last_seen', now.toString());

    setQuests(prev => {
      let changed = false;
      const updatedQuests = prev.map(quest => {
        const isScheduledToday = 
          quest.type === 'periodic' && (
            quest.periodicity === 'daily' || 
            (quest.periodicityDays && quest.periodicityDays.includes(currentDay))
          );

        if (isScheduledToday) {
          if (quest.lastResetDate !== todayStr) {
            changed = true;
            const wasCompleted = quest.completed && !quest.failed;
            return {
              ...quest,
              completed: false,
              failed: false,
              streak: wasCompleted ? (quest.streak || 0) : 0,
              lastResetDate: todayStr,
              subtasks: quest.subtasks?.map(st => ({ ...st, completed: false }))
            };
          }
        }
        return quest;
      });

      return changed ? updatedQuests : prev;
    });
  }, []);

  const addSystemMessage = (type: SystemMessage['type'], content: string) => {
    const newMessage: SystemMessage = {
      id: Math.random().toString(36).substr(2, 9),
      type,
      content,
      timestamp: Date.now(),
      read: false
    };
    setSystemMessages(prev => [newMessage, ...prev]);
    
    if (type === 'CRITICAL' || type === 'WARNING' || type === 'SECRET') {
      playNotificationSound();
      showNotification(`СИСТЕМНОЕ СООБЩЕНИЕ: ${type}`, { body: content });
    }
  };

  const clearSystemMessage = (id: string) => {
    setSystemMessages(prev => prev.filter(m => m.id !== id));
  };

  const setTriggerSuddenQuest = useCallback(() => {
    const randomQuest = SUDDEN_QUEST_POOL[Math.floor(Math.random() * SUDDEN_QUEST_POOL.length)];
    const newSudden = {
      id: Math.random().toString(36).substr(2, 9),
      title: randomQuest.title,
      description: randomQuest.description,
      durationSeconds: randomQuest.duration,
      rewardXp: randomQuest.xp,
      rewardGold: randomQuest.gold,
      startTime: Date.now(),
      remainingSeconds: randomQuest.duration,
      isActive: true
    };
    setSuddenQuest(newSudden);
    playNotificationSound();
    showNotification(`ВНЕЗАПНЫЙ КВЕСТ: ${newSudden.title}`, {
      body: newSudden.description,
      tag: 'sudden-quest',
      requireInteraction: true
    });
  }, []);

  // Sudden Quest Scheduled Trigger Logic
  useEffect(() => {
    const checkSuddenQuest = () => {
      const now = new Date();
      const nowStr = now.toISOString().split('T')[0];
      const lastFiredTimeStr = localStorage.getItem('system_last_sudden_timestamp');
      const lastFiredTime = lastFiredTimeStr ? parseInt(lastFiredTimeStr) : 0;
      const hoursSinceLastSudden = (Date.now() - lastFiredTime) / (1000 * 60 * 60);

      // Trigger if: No active sudden quest AND (it's a new day OR it's been more than 3 hours since last one)
      if (!suddenQuest && (localStorage.getItem('system_last_sudden_date') !== nowStr || hoursSinceLastSudden > 3)) {
        let targetTime = localStorage.getItem('system_sudden_target_time');
        const targetDate = localStorage.getItem('system_sudden_target_date');

        if (!targetTime || targetDate !== nowStr) {
          // Set a target time soon (within 2-15 minutes for current session)
          const randomOffsetMs = 2 * 60 * 1000 + Math.floor(Math.random() * 13 * 60 * 1000);
          
          const newTarget = Date.now() + randomOffsetMs;
          localStorage.setItem('system_sudden_target_time', newTarget.toString());
          localStorage.setItem('system_sudden_target_date', nowStr);
          targetTime = newTarget.toString();
          console.log(`[System] Next sudden quest scheduled in ${Math.round(randomOffsetMs/1000)}s`);
        }

        if (Date.now() >= parseInt(targetTime)) {
          setTriggerSuddenQuest();
          localStorage.setItem('system_last_sudden_date', nowStr);
          localStorage.setItem('system_last_sudden_timestamp', Date.now().toString());
        }
      }
    };

    const suddenInterval = setInterval(checkSuddenQuest, 10000); // Check every 10 seconds
    checkSuddenQuest();

    return () => clearInterval(suddenInterval);
  }, [suddenQuest === null, setTriggerSuddenQuest]);

  useEffect(() => {
    localStorage.setItem('system_stats', JSON.stringify(stats));
    
    // Level up notification
    const lastLevelStr = localStorage.getItem('system_last_reported_level');
    const lastLevel = lastLevelStr ? parseInt(lastLevelStr) : stats.level;
    if (stats.level > lastLevel) {
       addSystemMessage('ACHIEVEMENT', `ВНИМАНИЕ: Произошел скачок уровня. Текущий уровень: ${stats.level}. Лимиты Игрока пересчитаны.`);
       localStorage.setItem('system_last_reported_level', stats.level.toString());
    } else if (!lastLevelStr) {
       localStorage.setItem('system_last_reported_level', stats.level.toString());
    }
  }, [stats.level]);

  useEffect(() => {
    localStorage.setItem('system_skills', JSON.stringify(skills));
  }, [skills]);

  useEffect(() => {
    localStorage.setItem('system_quests', JSON.stringify(quests));
  }, [quests]);

  useEffect(() => {
    localStorage.setItem('system_dungeon', JSON.stringify(dungeon));
    if (dungeon) {
        localStorage.setItem('system_dungeon_last_tick', Date.now().toString());
    }
  }, [dungeon]);

  useEffect(() => {
    localStorage.setItem('system_sudden_quest', JSON.stringify(suddenQuest));
    if (suddenQuest) {
        localStorage.setItem('system_sudden_last_tick', Date.now().toString());
    }
  }, [suddenQuest]);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (dungeon && dungeon.isActive && dungeon.remainingSeconds > 0) {
      interval = setInterval(() => {
        setDungeon(prev => {
          if (!prev || !prev.isActive) return prev;
          if (prev.remainingSeconds <= 1) {
            return { ...prev, remainingSeconds: 0 };
          }
          return { ...prev, remainingSeconds: prev.remainingSeconds - 1 };
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [dungeon?.isActive, dungeon === null]);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (suddenQuest && suddenQuest.isActive && suddenQuest.remainingSeconds > 0) {
      interval = setInterval(() => {
        setSuddenQuest(prev => {
          if (!prev || !prev.isActive) return prev;
          if (prev.remainingSeconds <= 1) {
            failSuddenQuest();
            return null; // Return null to clear it if failed
          }
          return { ...prev, remainingSeconds: prev.remainingSeconds - 1 };
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [suddenQuest?.isActive, suddenQuest === null]);

  const updateStats = (updates: Partial<UserStats>) => {
    setStats(prev => ({ ...prev, ...updates }));
  };

  const addSkill = (name: string, color: string, icon: string, description?: string, rank: any = 'E', parentId?: string) => {
    const newSkill: Skill = {
      id: Math.random().toString(36).substr(2, 9),
      name: name.toUpperCase(),
      description,
      rank,
      level: 1,
      xp: 0,
      color: color || 'text-system-accent',
      icon: icon || 'Sparkles',
      parentId,
      requirements: parentId ? [{ skillId: parentId, level: 5 }] : undefined
    };
    setSkills(prev => [...prev, newSkill]);
  };

  const deleteSkill = (id: string) => {
    setSkills(prev => prev.filter(s => s.id !== id));
  };

  const updateSkill = (id: string, updates: Partial<Skill>) => {
    setSkills(prev => prev.map(s => s.id === id ? { ...s, ...updates } : s));
  };

  const addXp = (amount: number) => {
    setStats(prev => {
      let newXp = prev.xp + amount;
      let newLevel = prev.level;
      let newMaxXp = prev.maxXp;
      let newMaxHealth = prev.maxHealth;
      let newHealth = prev.health;
      
      let leveledUp = false;
      while (newXp >= newMaxXp) {
        newXp -= newMaxXp;
        newLevel += 1;
        newMaxXp = Math.floor(newMaxXp * 1.5);
        newMaxHealth += 20; // Увеличение Макс ХП на 20 за уровень
        leveledUp = true;
      }
      
      if (leveledUp) {
        newHealth = newMaxHealth; // Полное восстановление
      }
      
      return { 
        ...prev, 
        level: newLevel, 
        xp: newXp, 
        maxXp: newMaxXp, 
        maxHealth: newMaxHealth, 
        health: newHealth 
      };
    });
  };

  const addGold = (amount: number) => {
    setStats(prev => ({ ...prev, gold: prev.gold + amount }));
  };

  const completeQuest = (questId: string) => {
    const quest = quests.find(q => q.id === questId);
    if (!quest || quest.completed) return;

    let streak = quest.streak || 0;
    if (quest.type === 'periodic') {
      streak += 1;
    }

    setQuests(prev => prev.map(q => q.id === questId ? { ...q, completed: true, streak } : q));
    
    const multiplier = quest.type === 'periodic' && streak > 1 ? 1 + ((streak - 1) * 0.1) : 1;
    
    addXp(Math.floor(quest.rewardXp * (quest.type === 'periodic' ? multiplier : 1)));
    addGold(Math.floor(quest.rewardGold * multiplier));

    // System Secret Trigger
    if (streak === 7) {
      addSystemMessage('SECRET', 'Обнаружена аномалия: Ваша дисциплина превысила пороговое значение. Секретный бонус разблокирован.');
      addGold(500);
    }

    // Update skills
    if (quest.skillIds.length > 0) {
      setSkills(prev => prev.map(s => {
        if (quest.skillIds.includes(s.id)) {
          const rewardPerSkill = Math.floor((quest.rewardXp / 2) / quest.skillIds.length);
          const newXp = s.xp + rewardPerSkill;
          const xpToLevel = s.level * 500;
          
          if (newXp >= xpToLevel) {
            // Level up trigger
            addSystemMessage('ACHIEVEMENT', `Навык [${s.name}] развился до уровня ${s.level + 1}.`);
            return { ...s, level: s.level + 1, xp: newXp - xpToLevel };
          }
          return { ...s, xp: newXp };
        }
        return s;
      }));
    }
  };

  const failQuest = (questId: string) => {
    const quest = quests.find(q => q.id === questId);
    if (!quest || quest.completed) return;

    const penalty = HEALTH_PENALTY_PER_DIFFICULTY[quest.difficulty as keyof typeof HEALTH_PENALTY_PER_DIFFICULTY] || 5;
    
    setStats(prev => ({
      ...prev,
      health: Math.max(0, prev.health - penalty)
    }));

    setQuests(prev => prev.map(q => q.id === questId ? { ...q, completed: true, failed: true, streak: 0 } : q));
  };

  const toggleSubTask = (questId: string, subTaskId: string) => {
    setQuests(prev => prev.map(q => {
      if (q.id === questId && q.subtasks) {
        return {
          ...q,
          subtasks: q.subtasks.map(st => 
            st.id === subTaskId ? { ...st, completed: !st.completed } : st
          )
        };
      }
      return q;
    }));
  };

  const addQuest = (quest: Omit<Quest, 'id' | 'createdAt' | 'completed'>) => {
    const newQuest: Quest = {
      ...quest,
      id: Math.random().toString(36).substr(2, 9),
      createdAt: new Date().toISOString(),
      completed: false,
    };
    
    // If it's a main quest, unmark others (user specified they choose the main task)
    if (newQuest.isMain) {
       setQuests(prev => [...prev.map(q => ({ ...q, isMain: false })), newQuest]);
    } else {
       setQuests(prev => [newQuest, ...prev]);
    }
  };

  const deleteQuest = (id: string) => {
    setQuests(prev => prev.filter(q => q.id !== id));
  };

  const updateQuest = (id: string, updates: Partial<Quest>) => {
    setQuests(prev => prev.map(q => q.id === id ? { ...q, ...updates } : q));
  };

  const addQuestPhoto = (id: string, photoData: string) => {
    setQuests(prev => prev.map(q => {
      if (q.id === id) {
        const photos = q.proofPhotos || [];
        if (photos.length >= 6) return q; // Limit to 6 photos to save space
        return { ...q, proofPhotos: [...photos, photoData] };
      }
      return q;
    }));
  };

  const removeQuestPhoto = (id: string, photoIndex: number) => {
    setQuests(prev => prev.map(q => {
      if (q.id === id && q.proofPhotos) {
        return { 
          ...q, 
          proofPhotos: q.proofPhotos.filter((_, i) => i !== photoIndex) 
        };
      }
      return q;
    }));
  };

  const startDungeon = (durationMinutes: number, difficulty: DungeonSession['difficulty'], questId?: string) => {
    const bossNames = ['ТЕНЬ ЛЕНИ', 'ДЕМОН ПРОКРАСТИНАЦИИ', 'ХРАНИТЕЛЬ ХАОСА', 'ЛОГИЧЕСКИЙ СБОЙ', 'ПУСТОТНЫЙ ПРИЗРАК'];
    const bossName = bossNames[Math.floor(Math.random() * bossNames.length)];
    
    setDungeon({
      isActive: true,
      startTime: Date.now(),
      durationMinutes,
      remainingSeconds: durationMinutes * 60,
      questId,
      bossName,
      difficulty
    });
  };

  const cancelDungeon = () => {
    if (!dungeon) return;
    
    // Penalize health if interrupted
    const penalty = 10; // Fixed penalty for retreating
    setStats(prev => ({
      ...prev,
      health: Math.max(0, prev.health - penalty)
    }));
    
    setDungeon(null);
  };

  const completeDungeon = () => {
    if (!dungeon) return;
    
    const bonusGold = dungeon.durationMinutes * 5; // Example: 5 gold per minute
    addGold(bonusGold);
    
    if (dungeon.questId) {
      completeQuest(dungeon.questId);
    }
    
    setDungeon(null);
    return bonusGold;
  };

  const completeSuddenQuest = () => {
    if (!suddenQuest || !suddenQuest.isActive) return;
    
    addXp(suddenQuest.rewardXp);
    addGold(suddenQuest.rewardGold);
    
    setSuddenQuest(null);
  };

  const failSuddenQuest = () => {
    // Health penalty for failing sudden quest
    setStats(prev => ({
      ...prev,
      health: Math.max(0, prev.health - 10)
    }));
    setSuddenQuest(null);
  };

  return {
    stats,
    skills,
    quests,
    dungeon,
    suddenQuest,
    systemMessages,
    completeSuddenQuest,
    failSuddenQuest,
    clearSystemMessage,
    addSystemMessage,
    startDungeon,
    cancelDungeon,
    completeDungeon,
    addQuest,
    completeQuest,
    failQuest,
    toggleSubTask,
    deleteQuest,
    updateQuest,
    updateStats,
    addSkill,
    deleteSkill,
    updateSkill,
    addQuestPhoto,
    removeQuestPhoto,
    setTriggerSuddenQuest
  };
}
