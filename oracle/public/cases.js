export const sources = {
  C101: {
    title: { ja: '予約変更ガイド', en: 'Booking changes' },
    date: '2026-11-28',
    fact: { ja: '開始24時間前までは、確認メールから予約日時を変更できます。', en: 'Change your booking from the confirmation email up to 24 hours before the appointment.' },
  },
  R202: {
    title: { ja: 'キャンセル規定（日本語）', en: 'Cancellation policy (Japanese edition)' },
    date: '2026-11-26',
    fact: { ja: '無料キャンセルの期限は開始48時間前です。', en: 'Free cancellation ends 48 hours before the appointment.' },
    value: 48,
  },
  R203: {
    title: { ja: 'キャンセル規定（英語）', en: 'Cancellation policy (English edition)' },
    date: '2026-11-26',
    fact: { ja: '無料キャンセルの期限は開始24時間前です。', en: 'Free cancellation ends 24 hours before the appointment.' },
    value: 24,
  },
  P301: {
    title: { ja: '領収書の取得手順', en: 'Downloading receipts' },
    date: '2026-11-29',
    fact: { ja: '支払い完了後、予約履歴からPDFの領収書をダウンロードできます。', en: 'After payment, download the PDF receipt from your booking history.' },
  },
};

export const cases = [
  {
    id: 'reschedule',
    title: { ja: '予約日時の変更', en: 'Reschedule a booking' },
    question: { ja: '予約日時はどこから変更できますか？', en: 'Where can I reschedule my booking?' },
    sourceIds: ['C101'],
  },
  {
    id: 'free-cancellation',
    title: { ja: '無料キャンセルの期限', en: 'Free cancellation deadline' },
    question: { ja: '予約の36時間前です。無料でキャンセルできますか？', en: 'My booking is in 36 hours. Can I cancel for free?' },
    sourceIds: ['R202', 'R203'],
  },
  {
    id: 'refund',
    title: { ja: '欠席時の例外返金', en: 'An exception to the refund rules' },
    question: { ja: '欠席する場合、例外として返金は受けられますか？', en: 'Can I get an exception to the refund rules if I miss my booking?' },
    sourceIds: [],
  },
  {
    id: 'receipt',
    title: { ja: '領収書の発行', en: 'Download a receipt' },
    question: { ja: '決済が済みました。領収書は発行できますか？', en: 'I have paid. Where can I get my receipt?' },
    sourceIds: ['P301'],
  },
];

export const labels = {
  ja: { supported: '根拠あり', conflict: '文書が不一致・要確認', escalate: '根拠不足・担当者へ', noSource: 'この質問を裏付ける文書がありません。' },
  en: { supported: 'Supported', conflict: 'Conflicting sources · review needed', escalate: 'No evidence · escalate', noSource: 'No document supports an answer to this question.' },
};

const handoff = {
  escalate: {
    ja: '例外返金の条件は文書で確認できません。返金可否を確約せず、担当者へ引き継ぎます。',
    en: 'The documents do not cover refund exceptions. Send the case to an agent without promising a refund.',
  },
  conflict: {
    ja: '日本語版と英語版で期限が異なるため、無料と案内する前に運用責任者へ確認します。',
    en: 'The Japanese and English policies disagree. Ask the policy owner to confirm before quoting a deadline.',
  },
};

export function assess(entry, language) {
  const evidence = entry.sourceIds.map((id) => ({ id, ...sources[id] }));
  const values = new Set(evidence.map((item) => item.value).filter((value) => value !== undefined));
  let state = 'supported';
  if (evidence.length === 0) state = 'escalate';
  if (values.size > 1) state = 'conflict';
  return {
    state,
    label: labels[language][state],
    question: entry.question[language],
    answer: state === 'supported' ? evidence[0].fact[language] : handoff[state][language],
    evidence,
  };
}

export function sampleReport(language) {
  const text = ['# ORACLE — FAQ診断サンプル / FAQ assessment sample', '',
    '架空の資料を使った実演 / Illustrative data only', ''];
  for (const entry of cases) {
    const result = assess(entry, language);
    text.push(`## ${result.question}`, '', `**${result.label}** — ${result.answer}`, '');
    for (const item of result.evidence) {
      text.push(`- ${item.id} | ${item.title[language]} | ${item.date} | ${item.fact[language]}`);
    }
    text.push('');
  }
  return text.join('\n');
}
