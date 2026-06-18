import { Skill } from './types';

export const INITIAL_SKILLS: Skill[] = [];

export const RANK_ORDER = ['E', 'D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];


export const XP_PER_DIFFICULTY = {
  E: 50,
  D: 100,
  C: 250,
  B: 500,
  A: 1000,
  S: 2500,
  SS: 5000,
  SSS: 10000,
};

export const GOLD_PER_DIFFICULTY = {
  E: 10,
  D: 25,
  C: 75,
  B: 150,
  A: 400,
  S: 1000,
  SS: 2500,
  SSS: 5000,
};

export const HEALTH_PENALTY_PER_DIFFICULTY = {
  E: 5,
  D: 10,
  C: 15,
  B: 25,
  A: 40,
  S: 60,
  SS: 80,
  SSS: 100,
};

export const SUDDEN_QUEST_POOL = [
  { title: 'СРОЧНОЕ ПОРУЧЕНИЕ', description: 'Выпей стакан воды для поддержания гидратации.', duration: 300, xp: 100, gold: 20 },
  { title: 'РАЗМИНКА ТЕЛА', description: 'Сделай 10 отжиманий прямо сейчас.', duration: 180, xp: 150, gold: 30 },
  { title: 'ГЛАЗНОЙ ПЕРЕРЫВ', description: 'Смотри вдаль (не на экран) в течение 1 минуты.', duration: 60, xp: 50, gold: 10 },
  { title: 'БЫСТРАЯ ОЧИСТКА', description: 'Наведи порядок на рабочем столе.', duration: 300, xp: 120, gold: 25 },
  { title: 'ГЛУБОКОЕ ДЫХАНИЕ', description: 'Сделай 5 глубоких вдохов и выдохов.', duration: 90, xp: 40, gold: 5 }
];
