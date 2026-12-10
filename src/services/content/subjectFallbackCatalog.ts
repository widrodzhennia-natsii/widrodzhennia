export function getSubjectCategoryName(subjectCategory?: string): string {
  const key = String(subjectCategory || '')
    .trim()
    .toLowerCase();
  if (!key || key === 'custom' || key === 'general') {
    return key === 'custom' ? 'Власні матеріали' : 'Навчальний предмет';
  }
  if (key.includes('math')) return 'Математика';
  if (key.includes('algebra')) return 'Алгебра';
  if (key.includes('geometry')) return 'Геометрія';
  if (key.includes('history')) return 'Історія України';
  if (key.includes('science') || key.includes('nature') || key.includes('prirod')) return 'Природознавство';
  if (key.includes('physics')) return 'Фізика';
  if (key.includes('ukrainian') || key.includes('mova')) return 'Українська мова';
  if (key.includes('literature')) return 'Українська література';
  if (key.includes('informatics') || key === 'cs' || key.includes('_cs') || key.includes('info')) return 'Інформатика';
  if (key.includes('cyber')) return 'Кібербезпека';
  if (key.includes('music')) return 'Музичне мистецтво';
  if (key.includes('art') || key.includes('draw')) return 'Образотворче мистецтво';
  if (key.includes('biology')) return 'Біологія';
  if (key.includes('chemistry')) return 'Хімія';
  if (key.includes('geography')) return 'Географія';
  if (key.includes('english') || key.includes('foreign')) return 'Англійська мова';
  if (key.includes('technology') || key.includes('tech')) return 'Технології';
  if (key.includes('civic') || key.includes('citizen')) return 'Громадянська освіта';
  if (key.includes('ethic')) return 'Етика';
  if (key.includes('health') || key.includes('safety')) return 'Здоров’я і безпека';
  if (key.includes('astronomy')) return 'Астрономія';
  if (key.includes('ecology')) return 'Екологія';
  if (key.includes('law')) return 'Правознавство';
  if (key.includes('econom')) return 'Економіка';
  if (key.includes('logic')) return 'Логіка';

  // If the string already contains Cyrillic characters and no raw code separators, preserve human label
  if (/[а-яА-ЯіІїЇєЄґҐ]/.test(subjectCategory || '') && !/[_:]/.test(subjectCategory || '')) {
    return String(subjectCategory).trim();
  }
  return 'Навчальний предмет';
}

export function getFallbackSubjectLabel(subjectId: string): { name: string; icon: string; desc: string } {
  switch (subjectId) {
    case 'math':
      return { name: 'Математика', icon: '📐', desc: 'Навчальний курс математики.' };
    case 'history':
      return { name: 'Історія України', icon: '📜', desc: 'Навчальний курс історії.' };
    case 'science':
      return { name: 'Природознавство', icon: '🌿', desc: 'Дослідження природи та науки.' };
    case 'physics':
      return { name: 'Фізика', icon: '⚛️', desc: 'Фізичні закони та моделювання.' };
    case 'ukrainian':
      return { name: 'Українська мова', icon: '📖', desc: 'Правопис, фонетика, будова слова та синтаксис.' };
    case 'literature':
      return { name: 'Українська література', icon: '📚', desc: 'Сюжет, герої, поетичний ритм та аудіохрестоматія.' };
    case 'foreign':
      return { name: 'Англійська мова', icon: '🇬🇧', desc: 'Діалоги, граматика часів та аудіювання (A1–A2).' };
    case 'technology':
      return { name: 'Технології', icon: '🛠️', desc: 'Креслення деталей, проєкції та ощадливий розкрій.' };
    case 'biology':
      return { name: 'Біологія', icon: '🧬', desc: 'Клітина, екосистеми та основи генетики.' };
    case 'informatics':
      return { name: 'Інформатика', icon: '💻', desc: 'Алгоритми, логіка та цифрові технології.' };
    case 'cybersecurity':
      return { name: 'Кібербезпека', icon: '🛡️', desc: 'Цифрова гігієна, медіаграмотність та захист даних.' };
    case 'music':
      return { name: 'Музичне мистецтво', icon: '🎵', desc: 'Слух, пентатоніка, ритм і музична грамота.' };
    case 'art':
      return { name: 'Образотворче мистецтво', icon: '🎨', desc: 'Колір Іттена, орнамент, перспектива та світлотінь.' };
    default:
      return { name: getSubjectCategoryName(subjectId), icon: '📘', desc: 'Навчальний курс.' };
  }
}
