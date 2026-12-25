// Perayap yang mengambil konten untuk MELATIH model AI. Menolaknya tidak mengeluarkan situs dari Google/Bing
// maupun dari jawaban pencarian AI yang menautkan sumber (itu dikendalikan Googlebot dkk).
export const AI_TRAINING_CRAWLERS = [
  "GPTBot", "ClaudeBot", "anthropic-ai", "Google-Extended", "CCBot", "Applebot-Extended", "meta-externalagent", "Bytespider",
];
