import type { NarratorStyleOption, SampleSpecimen, VoiceOption } from "../types";

export const SAMPLE_SPECIMENS: SampleSpecimen[] = [
  {
    id: "pourover-coffee",
    title: "手沖咖啡濾杯組",
    category: "日常器物",
    imageUrl: "/src/assets/images/sample_pourover_coffee_1795853735082.jpg",
    hint: "陶瓷濾杯、玻璃分享壺與粗陶咖啡杯",
  },
  {
    id: "tabby-cat",
    title: "窗邊橘色虎斑貓",
    category: "動物",
    imageUrl: "/src/assets/images/sample_orange_tabby_cat_1795853734591.jpg",
    hint: "自然光下的長毛橘貓特寫",
  },
  {
    id: "mechanical-watch",
    title: "深藍面機械腕錶",
    category: "精密配件",
    imageUrl: "/src/assets/images/sample_mechanical_watch_1795853735722.jpg",
    hint: "精鋼錶殼搭配棕色縫線皮革錶帶",
  },
  {
    id: "hydrangea-vase",
    title: "霧面花瓶繡球花",
    category: "植物花卉",
    imageUrl: "/src/assets/images/sample_hydrangea_bouquet_1795853735294.jpg",
    hint: "藍紫漸層繡球花與亞麻桌巾",
  },
];

export const VOICE_OPTIONS: VoiceOption[] = [
  { id: "Kore", label: "Kore", tone: "溫潤女聲" },
  { id: "Puck", label: "Puck", tone: "輕快男聲" },
  { id: "Charon", label: "Charon", tone: "沉穩旁白" },
  { id: "Zephyr", label: "Zephyr", tone: "清亮自然" },
];

export const NARRATOR_STYLES: NarratorStyleOption[] = [
  { id: "monologue", label: "物件自白", tagline: "讓照片主角親自開口自我介紹" },
  { id: "naturalist", label: "博物圖鑑", tagline: "精準觀察材質、構造與生活脈絡" },
  { id: "storybook", label: "繪本說書", tagline: "充滿奇想與畫面感的說故事語氣" },
  { id: "poetic", label: "詩意散文", tagline: "描繪物件光影與靜謐瞬間" },
  { id: "critic", label: "機智點評", tagline: "幽默犀利又不失專業的毒舌觀察" },
];
