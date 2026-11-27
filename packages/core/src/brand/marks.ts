/**
 * CapyLang 로고 체계 (D-029). 원천은 Design 캔버스 "로고 체계" 시안이다.
 * 최종 그림은 PO 스티커 그림체로 다듬을 예정이며, 그때 이 문자열만 교체한다.
 * 값은 모두 고정 상수이므로 innerHTML로 넣어도 외부 입력이 섞이지 않는다.
 */
export type MarkName =
  'signatureZh' | 'signatureEn' | 'pattern' | 'roleplay' | 'listening' | 'review' | 'monogram';

const EYES_CREAM =
  '<path d="M38 55 q4 3 8 0" stroke="#F3EBDD" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M54 55 q4 3 8 0" stroke="#F3EBDD" stroke-width="2.4" fill="none" stroke-linecap="round"/>';

export const MARKS: Record<MarkName, string> = {
  signatureZh:
    '<rect width="100" height="100" rx="24" fill="#F3EBDD"/><path d="M24 22 q-3 -5 0 -10 q3 -5 0 -10" stroke="#9A8470" stroke-width="2" fill="none" stroke-linecap="round"/><path d="M76 22 q3 -5 0 -10 q-3 -5 0 -10" stroke="#9A8470" stroke-width="2" fill="none" stroke-linecap="round"/><circle cx="31" cy="40" r="5.5" fill="#8B654A"/><circle cx="69" cy="40" r="5.5" fill="#8B654A"/><ellipse cx="50" cy="58" rx="26" ry="20" fill="#8B654A"/><ellipse cx="50" cy="33" rx="12" ry="8" fill="#FFF8EC" stroke="#C9B79C" stroke-width="1.5"/><path d="M42 31 q5 -3 8 -8 M58 31 q-5 -3 -8 -8 M46 33 q3 -4 4 -10 M54 33 q-3 -4 -4 -10" stroke="#C9B79C" stroke-width="1.2" fill="none" stroke-linecap="round"/><circle cx="50" cy="23.5" r="1.8" fill="#C9B79C"/>' +
    EYES_CREAM +
    '<rect x="8" y="64" width="84" height="8" rx="3" fill="#B48A4E"/><rect x="11" y="72" width="78" height="20" rx="5" fill="#D8B37A"/><path d="M11 79 h78 M11 85 h78" stroke="#B48A4E" stroke-width="1.5"/><path d="M28 72 v20 M50 72 v20 M72 72 v20" stroke="#B48A4E" stroke-width="1"/>',
  signatureEn:
    '<rect width="100" height="100" rx="24" fill="#E4EDEF"/><rect x="4" y="80" width="9" height="20" fill="#A9BFC7"/><rect x="13" y="72" width="8" height="28" fill="#A9BFC7"/><rect x="21" y="84" width="7" height="16" fill="#A9BFC7"/><rect x="76" y="68" width="10" height="32" fill="#A9BFC7"/><rect x="79" y="60" width="4" height="8" fill="#A9BFC7"/><path d="M81 52 v8" stroke="#A9BFC7" stroke-width="1.5"/><rect x="86" y="78" width="10" height="22" fill="#A9BFC7"/><path d="M0 86 q12.5 -5 25 0 t25 0 t25 0 t25 0 v14 h-100z" fill="#7FB3C9"/><path d="M0 92 q12.5 -4 25 0 t25 0 t25 0 t25 0" stroke="#5B88A8" stroke-width="1.5" fill="none"/><circle cx="29" cy="46" r="5" fill="#8B654A"/><circle cx="63" cy="46" r="5" fill="#8B654A"/><ellipse cx="46" cy="66" rx="25" ry="21" fill="#8B654A"/><path d="M27 46 L29 31 L34 44 L37 27 L41 43 L46 24 L51 43 L55 27 L58 44 L63 31 L65 46 Z" fill="#A8C7BC" stroke="#4F7A6C" stroke-width="1.2" stroke-linejoin="round"/><rect x="27" y="43" width="38" height="5" rx="2" fill="#4F7A6C"/><path d="M66 62 L78 34" stroke="#8B654A" stroke-width="7" stroke-linecap="round"/><path d="M73 33 h10 l-2.5 6 h-5z" fill="#B48A4E"/><path d="M78 32 q-6 -7 0 -15 q6 8 0 15z" fill="#E3A35A"/><path d="M34 61 q4 3 8 0" stroke="#F3EBDD" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M50 61 q4 3 8 0" stroke="#F3EBDD" stroke-width="2.4" fill="none" stroke-linecap="round"/><ellipse cx="46" cy="73" rx="11" ry="8" fill="#C49A74"/><ellipse cx="42.5" cy="72" rx="1.6" ry="1.2" fill="#3B2B20"/><ellipse cx="49.5" cy="72" rx="1.6" ry="1.2" fill="#3B2B20"/>',
  pattern:
    '<rect width="100" height="100" rx="24" fill="#F3EBDD"/><circle cx="27" cy="31" r="7" fill="#8B654A"/><circle cx="73" cy="31" r="7" fill="#8B654A"/><ellipse cx="50" cy="56" rx="32" ry="28" fill="#8B654A"/><circle cx="38" cy="50" r="8" fill="none" stroke="#3B2B20" stroke-width="2.5"/><circle cx="62" cy="50" r="8" fill="none" stroke="#3B2B20" stroke-width="2.5"/><path d="M46 50 h8" stroke="#3B2B20" stroke-width="2.5"/><circle cx="38" cy="50" r="2" fill="#F3EBDD"/><circle cx="62" cy="50" r="2" fill="#F3EBDD"/><ellipse cx="50" cy="68" rx="14" ry="9" fill="#C49A74"/><ellipse cx="45" cy="67" rx="2" ry="1.5" fill="#3B2B20"/><ellipse cx="55" cy="67" rx="2" ry="1.5" fill="#3B2B20"/>',
  roleplay:
    '<path d="M20 10 h60 a14 14 0 0 1 14 14 v40 a14 14 0 0 1 -14 14 h-30 l-16 14 v-14 h-14 a14 14 0 0 1 -14 -14 v-40 a14 14 0 0 1 14 -14z" fill="#A9B99B"/><circle cx="35" cy="28" r="5.5" fill="#8B654A"/><circle cx="65" cy="28" r="5.5" fill="#8B654A"/><ellipse cx="50" cy="47" rx="23" ry="20" fill="#8B654A"/><path d="M38 43 q3.5 3 7 0" stroke="#F3EBDD" stroke-width="2.2" fill="none" stroke-linecap="round"/><path d="M55 43 q3.5 3 7 0" stroke="#F3EBDD" stroke-width="2.2" fill="none" stroke-linecap="round"/><ellipse cx="50" cy="55" rx="10" ry="7" fill="#C49A74"/><ellipse cx="46.5" cy="54" rx="1.5" ry="1.2" fill="#3B2B20"/><ellipse cx="53.5" cy="54" rx="1.5" ry="1.2" fill="#3B2B20"/>',
  listening:
    '<circle cx="50" cy="50" r="48" fill="#F3EBDD"/><ellipse cx="50" cy="58" rx="26" ry="23" fill="#8B654A"/><path d="M20 54 a30 30 0 0 1 60 0" stroke="#3B2B20" stroke-width="6" fill="none" stroke-linecap="round"/><rect x="13" y="48" width="13" height="22" rx="6" fill="#D9A58B"/><rect x="74" y="48" width="13" height="22" rx="6" fill="#D9A58B"/><path d="M37 54 q4 3 8 0" stroke="#F3EBDD" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M55 54 q4 3 8 0" stroke="#F3EBDD" stroke-width="2.4" fill="none" stroke-linecap="round"/><ellipse cx="50" cy="67" rx="12" ry="8.5" fill="#C49A74"/><ellipse cx="46" cy="66" rx="1.7" ry="1.3" fill="#3B2B20"/><ellipse cx="54" cy="66" rx="1.7" ry="1.3" fill="#3B2B20"/>',
  review:
    '<rect width="100" height="100" rx="24" fill="#8B654A"/><circle cx="27" cy="31" r="7" fill="#F3EBDD"/><circle cx="73" cy="31" r="7" fill="#F3EBDD"/><ellipse cx="50" cy="56" rx="32" ry="28" fill="#F3EBDD"/><path d="M33 50 q4.5 3.5 9 0" stroke="#3B2B20" stroke-width="2.6" fill="none" stroke-linecap="round"/><path d="M58 50 q4.5 3.5 9 0" stroke="#3B2B20" stroke-width="2.6" fill="none" stroke-linecap="round"/><ellipse cx="50" cy="67" rx="14" ry="10" fill="#D9A58B"/><ellipse cx="45" cy="65" rx="2" ry="1.6" fill="#3B2B20"/><ellipse cx="55" cy="65" rx="2" ry="1.6" fill="#3B2B20"/>',
  monogram:
    '<path d="M76 32 A32 32 0 1 0 76 68" stroke="#8B654A" stroke-width="16" fill="none" stroke-linecap="round"/><circle cx="38" cy="15" r="6" fill="#8B654A"/><circle cx="56" cy="13" r="6" fill="#8B654A"/><path d="M30 46 q4 3 8 0" stroke="#3B2B20" stroke-width="2.6" fill="none" stroke-linecap="round"/><circle cx="82" cy="32" r="3" fill="#3B2B20"/>',
};

export function markSvg(name: MarkName): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${MARKS[name]}</svg>`;
}
