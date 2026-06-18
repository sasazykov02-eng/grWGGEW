
async function callGeminiProxy(contents: any, model: string = 'gemini-3-flash-preview', config: any = {}) {
  const response = await fetch('/api/gemini', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt: contents, model, config })
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.error || `HTTP error! status: ${response.status}`);
  }

  return await response.json();
}

export async function generateQuestImage(title: string, rank: string): Promise<string | null> {
  try {
    const isHighRank = ['S', 'SS', 'SSS'].includes(rank);
    const prompt = `RPG art style, Solo Leveling anime aesthetic. 
      Visual representation of a quest: "${title}" (Rank: ${rank}).
      ${isHighRank ? "Dark atmosphere, glowing blue magical effects, epic scale." : "Clean fantasy illustration."}
      High resolution, cinematic, no text on image.`;

    const config = {
      imageConfig: {
        aspectRatio: "1:1"
      }
    };

    const data = await callGeminiProxy(prompt, 'gemini-2.5-flash-image', config);
    return data.image || null;
  } catch (error) {
    console.error("Gemini Image Gen Error:", error);
    return null;
  }
}

export async function generateQuestDescription(title: string, rank: string): Promise<string> {
  try {
    const isHighRank = ['S', 'SS', 'SSS'].includes(rank);
    const prompt = `Стиль: Система из Solo Leveling. 
      Квест: "${title}" (Ранг: ${rank})
      ${isHighRank ? "Спецификация: Сверхчеловеческая сложность. Тон угрожающий и пафосный." : "Спецификация: Базовый уровень подготовки"}
      Напиши: [КРАТКОЕ НАЗВАНИЕ]: [Художественное описание сути квеста].
      Текст: Русский. Одна строка.`;
    
    const data = await callGeminiProxy(prompt);
    return data.text || "Описание заблокировано Системой.";
  } catch (error: any) {
    console.error("Gemini Error:", error);
    return `Связь с астралом прервана: ${error.message || 'Ошибка соединения'}`;
  }
}

export async function generateSkillDescription(name: string, rank: string): Promise<string> {
  try {
    const isHighRank = ['S', 'SS', 'SSS'].includes(rank);
    const prompt = `Стиль: RPG Система.
      Навык: "${name}" (Класс: ${rank})
      ${isHighRank ? "Описание: Абсолютный уровень мощи." : "Описание: Начальная ступень развития."}
      Напиши: [НАЗВАНИЕ]: [Суть способности].
      Текст: Русский. Одна строка.`;

    const data = await callGeminiProxy(prompt);
    return data.text || "Потенциал не раскрыт.";
  } catch (error: any) {
    console.error("Gemini Error:", error);
    return `Архив навыков недоступен: ${error.message || 'Сбой данных'}`;
  }
}

export async function generateQuestOutcome(title: string, rank: string): Promise<string> {
  try {
    const prompt = `Квест "${title}" выполнен. 
      Напиши одну эпическую фразу поздравления от лица "Системы". 
      Текст: Русский. Без кавычек.`;

    const data = await callGeminiProxy(prompt);
    return data.text || "Вы выжили. Это главное.";
  } catch (error) {
    console.error("Gemini Error:", error);
    return "Ваше достижение зафиксировано.";
  }
}

export async function generateDailyTip(): Promise<string> {
  try {
    const prompt = `Ты - Эйкити Онидзука (GTO). 
      Дай один дерзкий, но жизненно важный совет Игроку на сегодня.
      Текст: Русский. 1-2 предложения. Без кавычек.`;

    const data = await callGeminiProxy(prompt);
    return data.text || "Эй, не стой столбом! Делай что-нибудь!";
  } catch (error) {
    console.error("Gemini Tip Error:", error);
    return "Главное — оставаться человеком, даже если ты герой игры.";
  }
}

export async function generateSystemCommentary(context: string): Promise<string> {
  try {
    const prompt = `Контекст: ${context}
      Ты - "Система". Твой тон холодный, механический. Обращайся "Игрок".
      Напиши одну системную фразу.
      Текст: Русский. Без кавычек.`;

    const data = await callGeminiProxy(prompt);
    return data.text || "Система наблюдает.";
  } catch (error) {
    console.error("Gemini System Error:", error);
    return "Присутствие зафиксировано.";
  }
}

export async function continueSystemChat(message: string): Promise<string> {
  try {
    const prompt = `Ты — 'Система' из аниме Solo Leveling. Твой голос холодный, механический и властный. Ты наблюдаешь за ростом Игрока. 
      Ответь на сообщение Игрока: "${message}". 
      Твои ответы должны быть лаконичными (1-3 предложения), таинственными и иногда суровыми. 
      Называй пользователя только 'Игрок'. Твоя цель — направлять его к величию через трудности.
      Текст: Русский.`;
    
    const data = await callGeminiProxy(prompt);
    return data.text || "Ошибка канала связи.";
  } catch (error: any) {
    console.error("Gemini Chat Error:", error);
    return `Система: ${error.message || "Сбой связи. Проверьте настройки Системы."}`;
  }
}
