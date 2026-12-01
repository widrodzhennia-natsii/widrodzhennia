export function getSubjectCategoryName(subjectCategory?: string): string {
  const key = String(subjectCategory || '').toLowerCase();
  if (key.includes('math')) return 'Математика';
  if (key.includes('history')) return 'Історія України';
  if (key.includes('science') || key.includes('nature')) return 'Природознавство';
  if (key.includes('physics')) return 'Фізика';
  if (key.includes('ukrainian') || key.includes('mova')) return 'Українська мова';
  if (key.includes('informatics') || key.includes('cs')) return 'Інформатика';
  if (key.includes('cyber')) return 'Кібербезпека';
  if (key.includes('music')) return 'Музичне мистецтво';
  if (key.includes('art') || key.includes('draw')) return 'Образотворче мистецтво';
  if (key.includes('biology')) return 'Біологія';
  if (key.includes('chemistry')) return 'Хімія';
  if (key.includes('geography')) return 'Географія';
  if (key.includes('english') || key.includes('foreign')) return 'Англійська мова';
  if (key.includes('literature')) return 'Українська література';
  if (key.includes('technology') || key.includes('tech')) return 'Технології';
  if (key.includes('algebra')) return 'Алгебра';
  if (key.includes('geometry')) return 'Геометрія';
  return subjectCategory && subjectCategory !== 'custom' ? subjectCategory : 'Навчальний предмет';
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
