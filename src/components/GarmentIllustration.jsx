import React from 'react';

/**
 * Resolves a muted Korean editorial palette (29CM / Ader Error wash tones)
 * from the garment's Chinese/English color descriptor.
 */
function getEditorialColorPalette(colorStr = '') {
  const c = colorStr.toLowerCase();
  if (/啡|棕|焦糖|brown|camel|tan/.test(c)) {
    return { fill: '#8C583A', fillLight: '#B48262', stroke: '#231914', accent: '#D8B296' };
  }
  if (/深藍|藏藍|navy/.test(c)) {
    return { fill: '#2B3A55', fillLight: '#425578', stroke: '#141B29', accent: '#7B90B5' };
  }
  if (/中藍|mid blue/.test(c)) {
    return { fill: '#4E6E96', fillLight: '#7392B8', stroke: '#18181B', accent: '#27272A' };
  }
  if (/深炭灰|炭灰|charcoal/.test(c)) {
    return { fill: '#3A3B40', fillLight: '#565860', stroke: '#18181B', accent: '#71737C' };
  }
  if (/復古黑|vintage black/.test(c)) {
    return { fill: '#35353B', fillLight: '#4E4E56', stroke: '#141418', accent: '#71717A' };
  }
  if (/黑|black/.test(c)) {
    return { fill: '#26262A', fillLight: '#3F3F46', stroke: '#121214', accent: '#52525B' };
  }
  if (/淺藍|天藍|light blue|sky/.test(c)) {
    return { fill: '#D7E5F0', fillLight: '#EAF2F8', stroke: '#1E293B', accent: '#94B3CC' };
  }
  if (/丹寧|牛仔|藍|denim|indigo|blue/.test(c)) {
    return { fill: '#5B7493', fillLight: '#7D95B3', stroke: '#1E293B', accent: '#C6D4E3' };
  }
  if (/粉紅|粉|pink|rose/.test(c)) {
    return { fill: '#EED1D6', fillLight: '#F7E5E8', stroke: '#3B282C', accent: '#D2A1AB' };
  }
  if (/漸變|格仔|check|plaid/.test(c)) {
    return { fill: '#C8C5BE', fillLight: '#E5E2DC', stroke: '#18181B', accent: '#6B6A66' };
  }
  if (/灰|銀|grey|gray|silver/.test(c)) {
    return { fill: '#C7C6C2', fillLight: '#E2E1DD', stroke: '#18181B', accent: '#8E8D88' };
  }
  if (/白|米|杏|cream|white|ivory|oat/.test(c)) {
    return { fill: '#F7F5F0', fillLight: '#FFFFFF', stroke: '#18181B', accent: '#D4CFC5' };
  }
  if (/綠|軍綠|olive|khaki|green/.test(c)) {
    return { fill: '#6F7A63', fillLight: '#929E86', stroke: '#1F241B', accent: '#B8C2AE' };
  }
  return { fill: '#DDD9D0', fillLight: '#EFECE5', stroke: '#18181B', accent: '#9A5B32' };
}

export function getColorSwatchHex(colorStr = '') {
  return getEditorialColorPalette(colorStr).fill;
}

export default function GarmentIllustration({ item, className = 'w-full h-full' }) {
  const palette = getEditorialColorPalette(item?.color || '');
  const nameLower = `${item?.brand || ''} ${item?.name || ''} ${(item?.tags || []).join(' ')}`.toLowerCase();
  const category = item?.category || '上衣';

  // 1. Leather Jacket (Standard Error Vintage Brown)
  if (category === '外套' && /皮|leather|vintage|biker/.test(nameLower)) {
    return (
      <svg viewBox="15 27 150 132" fill="none" className={className} aria-label={item?.name}>
        {/* Relaxed XL silhouette body & sleeves */}
        <path
          d="M54 36 L34 48 L18 118 L38 124 L50 74 L48 156 L132 156 L130 74 L142 124 L162 118 L146 48 L126 36 L106 30 L90 42 L74 30 Z"
          fill={palette.fill}
          fillOpacity="0.22"
          stroke={palette.stroke}
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        {/* Shirt-style vintage leather collar */}
        <path
          d="M72 30 L90 48 L108 30 M72 30 L64 46 L86 52 M108 30 L116 46 L94 52"
          fill={palette.fill}
          fillOpacity="0.35"
          stroke={palette.stroke}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        {/* Center zipper placket */}
        <line x1="90" y1="48" x2="90" y2="156" stroke={palette.stroke} strokeWidth="1.6" />
        {/* Zipper pull */}
        <rect x="87.5" y="55" width="5" height="9" rx="1.5" fill={palette.stroke} />
        {/* Diagonal welt pockets */}
        <path d="M58 114 L75 122" stroke={palette.stroke} strokeWidth="1.6" strokeLinecap="round" />
        <path d="M122 114 L105 122" stroke={palette.stroke} strokeWidth="1.6" strokeLinecap="round" />
        {/* Hem band & subtle leather sheen highlight */}
        <line x1="48" y1="145" x2="132" y2="145" stroke={palette.stroke} strokeWidth="1.2" strokeOpacity="0.6" />
        <path d="M62 66 Q66 86 63 102" stroke={palette.accent} strokeWidth="1.4" strokeLinecap="round" strokeOpacity="0.7" />
        <path d="M32 62 L24 98" stroke={palette.accent} strokeWidth="1.2" strokeLinecap="round" strokeOpacity="0.65" />
      </svg>
    );
  }

  // 2. Track / Sport Jacket (Adidas)
  if (category === '外套' && /運動|adidas|track|sport|風褸/.test(nameLower)) {
    return (
      <svg viewBox="15 23 150 134" fill="none" className={className} aria-label={item?.name}>
        {/* Stand collar */}
        <path
          d="M74 26 L106 26 L108 42 L72 42 Z"
          fill={palette.fill}
          fillOpacity="0.28"
          stroke={palette.stroke}
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        {/* Raglan sporty body */}
        <path
          d="M72 38 L34 52 L18 122 L38 126 L52 78 L52 154 L128 154 L128 78 L142 126 L162 122 L146 52 L108 38 Z"
          fill={palette.fill}
          fillOpacity="0.2"
          stroke={palette.stroke}
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        {/* Center zip */}
        <line x1="90" y1="26" x2="90" y2="154" stroke={palette.stroke} strokeWidth="1.5" />
        {/* Iconic 3 stripes along sleeves */}
        <path d="M66 41 L32 58 L20 110" stroke={palette.stroke} strokeWidth="1.15" strokeOpacity="0.85" />
        <path d="M69 44 L36 61 L25 112" stroke={palette.stroke} strokeWidth="1.15" strokeOpacity="0.85" />
        <path d="M114 41 L148 58 L160 110" stroke={palette.stroke} strokeWidth="1.15" strokeOpacity="0.85" />
        <path d="M111 44 L144 61 L155 112" stroke={palette.stroke} strokeWidth="1.15" strokeOpacity="0.85" />
        {/* Ribbed hem & cuffs */}
        <line x1="52" y1="144" x2="128" y2="144" stroke={palette.stroke} strokeWidth="1.3" />
        <line x1="20" y1="115" x2="40" y2="120" stroke={palette.stroke} strokeWidth="1.3" />
        <line x1="160" y1="115" x2="140" y2="120" stroke={palette.stroke} strokeWidth="1.3" />
        {/* Minimal chest emblem */}
        <path d="M104 68 L112 68 M106 64 L110 64" stroke={palette.stroke} strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    );
  }

  // 3. Generic Outerwear / Coat / Blazer
  if (category === '外套') {
    return (
      <svg viewBox="17 27 146 140" fill="none" className={className} aria-label={item?.name}>
        <path
          d="M66 30 L34 46 L20 124 L40 128 L52 78 L48 164 L132 164 L128 78 L140 128 L160 124 L146 46 L114 30 L90 48 Z"
          fill={palette.fill}
          fillOpacity="0.22"
          stroke={palette.stroke}
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <path d="M66 30 L78 72 L90 48 L102 72 L114 30" stroke={palette.stroke} strokeWidth="1.5" strokeLinejoin="round" />
        <line x1="90" y1="48" x2="90" y2="164" stroke={palette.stroke} strokeWidth="1.4" />
        <circle cx="83" cy="96" r="2.2" fill={palette.stroke} />
        <circle cx="83" cy="118" r="2.2" fill={palette.stroke} />
        <rect x="58" y="122" width="18" height="16" stroke={palette.stroke} strokeWidth="1.3" />
        <rect x="104" y="122" width="18" height="16" stroke={palette.stroke} strokeWidth="1.3" />
      </svg>
    );
  }

  // 4. Ombre Check Hooded Shirt (with hood)
  if (category === '上衣' && /連帽|hood|ombre/.test(nameLower)) {
    return (
      <svg viewBox="15 11 150 158" fill="none" className={className} aria-label={item?.name}>
        <defs>
          <linearGradient id={`ombre-${item?.id || 'chk'}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#18181B" stopOpacity="0.22" />
            <stop offset="55%" stopColor="#9A5B32" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#18181B" stopOpacity="0.06" />
          </linearGradient>
        </defs>
        {/* Hood */}
        <path
          d="M66 42 C64 20 76 14 90 14 C104 14 116 20 114 42 C104 48 76 48 66 42 Z"
          fill="#18181B"
          fillOpacity="0.14"
          stroke={palette.stroke}
          strokeWidth="1.65"
        />
        {/* Oversized shirt silhouette */}
        <path
          d="M66 40 L34 52 L18 122 L38 128 L52 80 L50 160 Q90 168 130 160 L128 80 L142 128 L162 122 L146 52 L114 40 Z"
          fill={`url(#ombre-${item?.id || 'chk'})`}
          stroke={palette.stroke}
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        {/* Minimal editorial check grid inside body */}
        <g stroke={palette.stroke} strokeWidth="0.75" strokeOpacity="0.32">
          <line x1="66" y1="45" x2="66" y2="160" />
          <line x1="82" y1="46" x2="82" y2="162" />
          <line x1="98" y1="46" x2="98" y2="162" />
          <line x1="114" y1="45" x2="114" y2="160" />
          <line x1="51" y1="74" x2="129" y2="74" />
          <line x1="51" y1="96" x2="129" y2="96" />
          <line x1="51" y1="118" x2="129" y2="118" />
          <line x1="50" y1="140" x2="130" y2="140" />
        </g>
        {/* Center placket & hood drawstrings */}
        <line x1="90" y1="46" x2="90" y2="163" stroke={palette.stroke} strokeWidth="1.5" />
        <path d="M84 46 L82 70 M96 46 L98 70" stroke={palette.stroke} strokeWidth="1.35" strokeLinecap="round" />
        <rect x="100" y="76" width="16" height="18" rx="1" stroke={palette.stroke} strokeWidth="1.3" fill="#FFFFFF" fillOpacity="0.45" />
      </svg>
    );
  }

  // 4b. Vintage Oversized Check Shirt (Collared, no hood — e.g. STANDARDERROR Check Shirt)
  if (category === '上衣' && /格仔|check|plaid/.test(nameLower)) {
    return (
      <svg viewBox="15 27 150 139" fill="none" className={className} aria-label={item?.name}>
        <path
          d="M70 30 L34 46 L18 122 L38 126 L52 76 L50 156 Q90 166 130 156 L128 76 L142 126 L162 122 L146 46 L110 30 L90 42 Z"
          fill={palette.fill}
          fillOpacity="0.28"
          stroke={palette.stroke}
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        {/* Subtle vintage check grid */}
        <g stroke={palette.stroke} strokeWidth="0.8" strokeOpacity="0.34">
          <line x1="66" y1="44" x2="66" y2="159" />
          <line x1="82" y1="45" x2="82" y2="161" />
          <line x1="98" y1="45" x2="98" y2="161" />
          <line x1="114" y1="44" x2="114" y2="159" />
          <line x1="51" y1="70" x2="129" y2="70" />
          <line x1="51" y1="94" x2="129" y2="94" />
          <line x1="51" y1="118" x2="129" y2="118" />
          <line x1="50" y1="142" x2="130" y2="142" />
        </g>
        <path
          d="M70 30 L76 52 L90 42 L104 52 L110 30"
          fill={palette.fillLight}
          fillOpacity="0.5"
          stroke={palette.stroke}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <line x1="90" y1="42" x2="90" y2="161" stroke={palette.stroke} strokeWidth="1.45" />
        <rect x="102" y="74" width="16" height="18" stroke={palette.stroke} strokeWidth="1.3" fill="#FFFFFF" fillOpacity="0.3" />
      </svg>
    );
  }

  // 4c. Layered Cropped Knit Pullover (假兩件短版針織 — ALYSS Denim Layered)
  if (category === '上衣' && /假兩件|layered|cropped|短版/.test(nameLower)) {
    return (
      <svg viewBox="17 31 146 135" fill="none" className={className} aria-label={item?.name}>
        {/* Inner layered dark shirt hem peeking cleanly below cropped knit */}
        <path
          d="M54 134 L126 134 L128 158 Q90 166 52 158 Z"
          fill="#26262A"
          fillOpacity="0.32"
          stroke="#18181B"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {/* Inner layered cuffs */}
        <path d="M22 114 L40 118 L38 127 L20 123 Z" fill="#26262A" fillOpacity="0.3" stroke="#18181B" strokeWidth="1.35" />
        <path d="M158 114 L140 118 L142 127 L160 123 Z" fill="#26262A" fillOpacity="0.3" stroke="#18181B" strokeWidth="1.35" />
        {/* Cropped denim-blue knit body */}
        <path
          d="M68 34 C76 44 104 44 112 34 L144 48 L158 114 L140 118 L128 76 L128 136 L52 136 L52 76 L40 118 L22 114 L36 48 Z"
          fill={palette.fill}
          fillOpacity="0.4"
          stroke={palette.stroke}
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <path d="M66 36 C76 48 104 48 114 36" stroke={palette.stroke} strokeWidth="1.6" />
        {/* Cropped knit rib band */}
        <line x1="52" y1="127" x2="128" y2="127" stroke={palette.stroke} strokeWidth="1.35" />
      </svg>
    );
  }

  // 5. Knit Sweater (Mock Neck / Henry Neck / Cable Knit / Pink Knit)
  if (category === '上衣' && /針織|冷衫|毛衣|麻花|亨利|半高領|knit|sweater|pullover|衛衣/.test(nameLower)) {
    const isMockNeck = /半高領|mock/.test(nameLower);
    const isHenryNeck = /亨利|henry|henley/.test(nameLower);
    const isCable = /麻花|cable/.test(nameLower);
    return (
      <svg viewBox="17 21 146 138" fill="none" className={className} aria-label={item?.name}>
        {/* Relaxed knit sweater body */}
        <path
          d={
            isMockNeck
              ? 'M72 24 L108 24 L112 38 L144 48 L160 120 L140 124 L128 78 L128 156 L52 156 L52 78 L40 124 L20 120 L36 48 L68 38 Z'
              : 'M68 34 C76 44 104 44 112 34 L144 48 L160 120 L140 124 L128 78 L128 156 L52 156 L52 78 L40 124 L20 120 L36 48 Z'
          }
          fill={palette.fill}
          fillOpacity={/粉紅|pink/.test(nameLower) ? '0.52' : '0.32'}
          stroke={palette.stroke}
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        {/* Neckline detail: Mock neck, Henry button placket, or ribbed crew */}
        {isMockNeck ? (
          <path d="M68 38 C78 44 102 44 112 38" stroke={palette.stroke} strokeWidth="1.4" />
        ) : (
          <path
            d="M65 36 C75 49 105 49 115 36"
            stroke={palette.stroke}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        )}
        {isHenryNeck && (
          <g>
            <path d="M86 45 L86 76 L94 76 L94 45" stroke={palette.stroke} strokeWidth="1.35" fill="#FFFFFF" fillOpacity="0.25" />
            <circle cx="90" cy="54" r="1.7" fill={palette.stroke} />
            <circle cx="90" cy="64" r="1.7" fill={palette.stroke} />
            <circle cx="90" cy="72" r="1.7" fill={palette.stroke} />
          </g>
        )}
        {/* Cable knit braid texture vs subtle vertical rib */}
        {isCable ? (
          <g stroke={palette.stroke} strokeWidth="1.05" strokeOpacity="0.34" fill="none">
            <path d="M68 54 Q73 68 68 82 Q63 96 68 110 Q73 124 68 138" />
            <path d="M90 80 Q95 94 90 108 Q85 122 90 138" />
            <path d="M112 54 Q117 68 112 82 Q107 96 112 110 Q117 124 112 138" />
          </g>
        ) : (
          <g stroke={palette.stroke} strokeWidth="0.9" strokeOpacity="0.22" strokeDasharray="3 4">
            <line x1="68" y1="54" x2="68" y2="142" />
            <line x1="82" y1="56" x2="82" y2="142" />
            <line x1="98" y1="56" x2="98" y2="142" />
            <line x1="112" y1="54" x2="112" y2="142" />
          </g>
        )}
        {/* Ribbed bottom hem & sleeve cuffs */}
        <path d="M52 144 L128 144" stroke={palette.stroke} strokeWidth="1.4" />
        <g stroke={palette.stroke} strokeWidth="1" strokeOpacity="0.5">
          <line x1="62" y1="144" x2="62" y2="156" />
          <line x1="74" y1="144" x2="74" y2="156" />
          <line x1="86" y1="144" x2="86" y2="156" />
          <line x1="98" y1="144" x2="98" y2="156" />
          <line x1="110" y1="144" x2="110" y2="156" />
          <line x1="120" y1="144" x2="120" y2="156" />
        </g>
        <line x1="22" y1="112" x2="42" y2="116" stroke={palette.stroke} strokeWidth="1.3" />
        <line x1="158" y1="112" x2="138" y2="116" stroke={palette.stroke} strokeWidth="1.3" />
      </svg>
    );
  }

  // 6. Oxford Shirt & Default Tops
  if (category === '上衣') {
    return (
      <svg viewBox="15 27 150 139" fill="none" className={className} aria-label={item?.name}>
        {/* Crisp Oversized Oxford Shirt */}
        <path
          d="M70 30 L34 46 L18 122 L38 126 L52 76 L50 156 Q90 166 130 156 L128 76 L142 126 L162 122 L146 46 L110 30 L90 42 Z"
          fill={palette.fill}
          fillOpacity="0.34"
          stroke={palette.stroke}
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        {/* Button-down collar points */}
        <path
          d="M70 30 L76 52 L90 42 L104 52 L110 30"
          fill={palette.fillLight}
          fillOpacity="0.55"
          stroke={palette.stroke}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {/* Placket & minimalist buttons */}
        <line x1="90" y1="42" x2="90" y2="161" stroke={palette.stroke} strokeWidth="1.4" />
        <circle cx="90" cy="64" r="1.8" fill={palette.stroke} />
        <circle cx="90" cy="84" r="1.8" fill={palette.stroke} />
        <circle cx="90" cy="104" r="1.8" fill={palette.stroke} />
        <circle cx="90" cy="124" r="1.8" fill={palette.stroke} />
        <circle cx="90" cy="144" r="1.8" fill={palette.stroke} />
        {/* Chest pocket */}
        <path d="M102 74 L118 74 L118 90 L110 94 L102 90 Z" stroke={palette.stroke} strokeWidth="1.35" fill={palette.fillLight} fillOpacity="0.35" />
        {/* Cuffs */}
        <line x1="20" y1="114" x2="40" y2="118" stroke={palette.stroke} strokeWidth="1.3" />
        <line x1="160" y1="114" x2="140" y2="118" stroke={palette.stroke} strokeWidth="1.3" />
      </svg>
    );
  }

  // 7. Wide-leg Jeans
  if (category === '下身' && /牛仔|丹寧|jean|denim/.test(nameLower)) {
    return (
      <svg viewBox="37 21 106 156" fill="none" className={className} aria-label={item?.name}>
        {/* Wide-leg Denim silhouette */}
        <path
          d="M54 24 L126 24 L140 174 L98 174 L90 80 L82 174 L40 174 Z"
          fill={palette.fill}
          fillOpacity="0.32"
          stroke={palette.stroke}
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        {/* Waistband & belt loops */}
        <line x1="53" y1="36" x2="127" y2="36" stroke={palette.stroke} strokeWidth="1.5" />
        <line x1="66" y1="24" x2="66" y2="36" stroke={palette.stroke} strokeWidth="1.4" />
        <line x1="114" y1="24" x2="114" y2="36" stroke={palette.stroke} strokeWidth="1.4" />
        <circle cx="90" cy="30" r="2.2" fill={palette.stroke} />
        {/* Fly J-stitch */}
        <path d="M90 36 L90 66 Q90 73 84 74" stroke={palette.stroke} strokeWidth="1.3" />
        {/* Curved denim scoop pockets + coin pocket */}
        <path d="M53 56 Q68 55 71 36" stroke={palette.stroke} strokeWidth="1.3" />
        <path d="M127 56 Q112 55 109 36" stroke={palette.stroke} strokeWidth="1.3" />
        <path d="M111 45 L121 45" stroke="#9A5B32" strokeWidth="1.4" />
        {/* Subtle contrast topstitching along wide legs */}
        <line x1="45" y1="168" x2="80" y2="168" stroke="#9A5B32" strokeWidth="1.1" strokeDasharray="3 2" />
        <line x1="100" y1="168" x2="135" y2="168" stroke="#9A5B32" strokeWidth="1.1" strokeDasharray="3 2" />
      </svg>
    );
  }

  // 7.5 Wide Bermuda Shorts (knee-length silhouette when name/tags include 短褲 / shorts)
  if (
    category === '下身' &&
    /短褲|shorts|五分褲|半褲|bermuda/.test(`${nameLower} ${(item?.tags || []).join(' ').toLowerCase()}`)
  ) {
    return (
      <svg viewBox="38 21 104 94" fill="none" className={className} aria-label={item?.name}>
        {/* Wide knee-length editorial shorts */}
        <path
          d="M55 24 L125 24 L138 111 L97 111 L90 74 L83 111 L42 111 Z"
          fill={palette.fill}
          fillOpacity="0.28"
          stroke={palette.stroke}
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        {/* Waistband & fly */}
        <line x1="54" y1="36" x2="126" y2="36" stroke={palette.stroke} strokeWidth="1.5" />
        <line x1="90" y1="36" x2="90" y2="70" stroke={palette.stroke} strokeWidth="1.35" />
        {/* Side pockets & subtle pleats */}
        <path d="M54 44 L61 66" stroke={palette.stroke} strokeWidth="1.25" strokeOpacity="0.7" />
        <path d="M126 44 L119 66" stroke={palette.stroke} strokeWidth="1.25" strokeOpacity="0.7" />
        <path d="M68 36 L65 56 M112 36 L115 56" stroke={palette.stroke} strokeWidth="1.2" strokeLinecap="round" strokeOpacity="0.65" />
        {/* Hem stitch */}
        <line x1="43" y1="104" x2="84" y2="104" stroke={palette.stroke} strokeWidth="1.1" strokeOpacity="0.45" />
        <line x1="96" y1="104" x2="137" y2="104" stroke={palette.stroke} strokeWidth="1.1" strokeOpacity="0.45" />
      </svg>
    );
  }

  // 8. Pleated / Plaid Check / Wide-leg Trousers (Default Bottoms)
  if (category === '下身') {
    const isPleated = /風琴|打褶|雙褶|單褶|pleat|two-tuck|slacks/.test(nameLower);
    const isPlaid = /格仔|plaid|check/.test(nameLower);
    return (
      <svg viewBox="38 21 104 156" fill="none" className={className} aria-label={item?.name}>
        {/* Wide architectural trousers */}
        <path
          d="M55 24 L125 24 L139 174 L97 174 L90 78 L83 174 L41 174 Z"
          fill={palette.fill}
          fillOpacity="0.28"
          stroke={palette.stroke}
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        {/* Plaid check grid overlay for check pants */}
        {isPlaid && (
          <g stroke={palette.stroke} strokeWidth="0.7" strokeOpacity="0.3">
            <line x1="64" y1="36" x2="54" y2="174" />
            <line x1="78" y1="36" x2="72" y2="174" />
            <line x1="102" y1="36" x2="108" y2="174" />
            <line x1="116" y1="36" x2="126" y2="174" />
            <line x1="53" y1="60" x2="127" y2="60" />
            <line x1="51" y1="88" x2="88" y2="88" />
            <line x1="92" y1="88" x2="129" y2="88" />
            <line x1="48" y1="116" x2="86" y2="116" />
            <line x1="94" y1="116" x2="132" y2="116" />
            <line x1="45" y1="144" x2="84" y2="144" />
            <line x1="96" y1="144" x2="135" y2="144" />
          </g>
        )}
        {/* Tailored waistband */}
        <line x1="54" y1="36" x2="126" y2="36" stroke={palette.stroke} strokeWidth="1.5" />
        <line x1="90" y1="36" x2="90" y2="74" stroke={palette.stroke} strokeWidth="1.35" />
        {/* Slash side pockets */}
        <path d="M54 44 L61 68" stroke={palette.stroke} strokeWidth="1.25" strokeOpacity="0.7" />
        <path d="M126 44 L119 68" stroke={palette.stroke} strokeWidth="1.25" strokeOpacity="0.7" />
        {/* Double pleats & sharp center drape creases */}
        {isPleated ? (
          <>
            <path d="M68 36 L64 62 M75 36 L73 58" stroke={palette.stroke} strokeWidth="1.35" strokeLinecap="round" />
            <path d="M112 36 L116 62 M105 36 L107 58" stroke={palette.stroke} strokeWidth="1.35" strokeLinecap="round" />
            <line x1="65" y1="68" x2="60" y2="164" stroke={palette.stroke} strokeWidth="1" strokeOpacity="0.38" />
            <line x1="115" y1="68" x2="120" y2="164" stroke={palette.stroke} strokeWidth="1" strokeOpacity="0.38" />
          </>
        ) : (
          <>
            <line x1="67" y1="54" x2="61" y2="166" stroke={palette.stroke} strokeWidth="1" strokeOpacity="0.32" />
            <line x1="113" y1="54" x2="119" y2="166" stroke={palette.stroke} strokeWidth="1" strokeOpacity="0.32" />
          </>
        )}
      </svg>
    );
  }

  // 9. Shoes (Dr. Martens Derby with signature yellow welt stitch)
  if (category === '鞋履') {
    const isDrMartens = /martens|黃線|皮鞋|厚底|derby/.test(nameLower);
    return (
      <svg viewBox="26 41 132 72" fill="none" className={className} aria-label={item?.name}>
        {/* Back shoe subtle silhouette */}
        <path
          d="M36 52 L54 44 L78 58 L114 66 C126 69 130 78 128 84 L32 84 Z"
          fill={palette.fill}
          fillOpacity="0.14"
          stroke={palette.stroke}
          strokeWidth="1.3"
          strokeOpacity="0.45"
          strokeLinejoin="round"
        />
        {/* Front chunky Derby leather shoe */}
        <path
          d="M34 62 C36 52 50 48 64 56 L92 70 L132 76 C148 79 156 88 154 98 L30 98 C28 86 30 72 34 62 Z"
          fill={palette.fill}
          fillOpacity="0.34"
          stroke={palette.stroke}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        {/* Chunky platform sole */}
        <path
          d="M30 98 L154 98 L152 110 L96 110 L90 106 L74 106 L70 110 L32 110 Z"
          fill="#18181B"
          fillOpacity="0.82"
          stroke={palette.stroke}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        {/* Signature Dr. Martens Yellow Welt Stitch */}
        {isDrMartens && (
          <line
            x1="33"
            y1="98"
            x2="152"
            y2="98"
            stroke="#EAB308"
            strokeWidth="2.4"
            strokeDasharray="4 3.5"
            strokeLinecap="round"
          />
        )}
        {/* Derby laces & eyelets */}
        <path d="M72 62 L80 57 M80 66 L88 61 M88 70 L96 65" stroke={palette.stroke} strokeWidth="1.6" strokeLinecap="round" />
        {/* Heel pull loop */}
        <path d="M35 58 C29 50 32 42 39 46" stroke={palette.stroke} strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }

  const isAccCat = category === '配飾' || category === '配件';
  const isBagCat = category === '袋款';
  const subCat = item?.sub_category || '';

  // 10. AirPods Max Over-Ear Headphones
  if (isAccCat && /airpods|頭戴|headphone/.test(nameLower)) {
    return (
      <svg viewBox="30 23 120 126" fill="none" className={className} aria-label={item?.name}>
        {/* Mesh Canopy Headband */}
        <path
          d="M44 96 C44 42 66 26 90 26 C114 26 136 42 136 96"
          stroke={palette.stroke}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <path
          d="M52 96 C52 49 70 35 90 35 C110 35 128 49 128 96"
          stroke={palette.stroke}
          strokeWidth="1.2"
          strokeDasharray="2 3"
          strokeOpacity="0.6"
        />
        {/* Telescoping arms */}
        <line x1="48" y1="88" x2="48" y2="108" stroke={palette.stroke} strokeWidth="2.2" />
        <line x1="132" y1="88" x2="132" y2="108" stroke={palette.stroke} strokeWidth="2.2" />
        {/* Left Anodized Aluminum Ear Cup */}
        <rect
          x="33"
          y="96"
          width="28"
          height="50"
          rx="13"
          fill={palette.fill}
          fillOpacity="0.45"
          stroke={palette.stroke}
          strokeWidth="1.8"
        />
        <rect
          x="55"
          y="100"
          width="9"
          height="42"
          rx="4.5"
          fill="#18181B"
          fillOpacity="0.16"
          stroke={palette.stroke}
          strokeWidth="1.3"
        />
        {/* Right Ear Cup + Digital Crown */}
        <rect
          x="119"
          y="96"
          width="28"
          height="50"
          rx="13"
          fill={palette.fill}
          fillOpacity="0.45"
          stroke={palette.stroke}
          strokeWidth="1.8"
        />
        <rect
          x="116"
          y="100"
          width="9"
          height="42"
          rx="4.5"
          fill="#18181B"
          fillOpacity="0.16"
          stroke={palette.stroke}
          strokeWidth="1.3"
        />
        {/* Digital crown dial */}
        <rect x="134" y="92" width="7" height="4" rx="1.5" fill={palette.stroke} />
      </svg>
    );
  }

  // 11. Classic Wired Earphones
  if (isAccCat && (subCat === '耳機／數碼裝備' || /有線|耳機|earphone|earbud/.test(nameLower))) {
    return (
      <svg viewBox="51 29 78 139" fill="none" className={className} aria-label={item?.name}>
        {/* Left & right classic white earbuds */}
        <path
          d="M54 38 C54 31 63 29 68 35 C71 39 69 47 64 49 L62 66 L56 66 L56 48 C54 45 54 41 54 38 Z"
          fill="#FFFFFF"
          stroke={palette.stroke}
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <path
          d="M126 38 C126 31 117 29 112 35 C109 39 111 47 116 49 L118 66 L124 66 L124 48 C126 45 126 41 126 38 Z"
          fill="#FFFFFF"
          stroke={palette.stroke}
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        {/* Editorial flowing cable */}
        <path
          d="M59 66 C59 94 90 94 90 112 C90 94 121 94 121 66"
          stroke={palette.stroke}
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        {/* Inline mic pill */}
        <rect x="115" y="76" width="6" height="14" rx="3" fill="#FFFFFF" stroke={palette.stroke} strokeWidth="1.4" />
        {/* Artistic coiled cord loop */}
        <path
          d="M90 112 C90 132 62 126 62 142 C62 156 116 156 116 138 C116 126 98 134 94 156"
          stroke={palette.stroke}
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        {/* 3.5mm jack */}
        <rect x="91" y="155" width="6" height="10" rx="1.5" fill={palette.stroke} />
      </svg>
    );
  }

  // 11b. Silk Solid Tie / Narrow Tie / Scarf
  if (isAccCat && (subCat === '領呔／頸巾' || /領呔|領帶|頸巾|tie|scarf/.test(nameLower))) {
    const isNarrow = /窄版|narrow|slim/.test(nameLower);
    const bladeHalf = isNarrow ? 10 : 16;
    const neckHalf = isNarrow ? 5 : 6.5;
    return (
      <svg viewBox="68 17 44 154" fill="none" className={className} aria-label={item?.name}>
        {/* Windsor knot */}
        <path
          d={`M${90 - neckHalf - 5} 20 L${90 + neckHalf + 5} 20 L${90 + neckHalf} 40 L${90 - neckHalf} 40 Z`}
          fill={palette.fill}
          fillOpacity="0.46"
          stroke={palette.stroke}
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        {/* Tailored silk tie blade */}
        <path
          d={`M${90 - neckHalf} 40 L${90 + neckHalf} 40 L${90 + bladeHalf} 148 L90 168 L${90 - bladeHalf} 148 Z`}
          fill={palette.fill}
          fillOpacity="0.36"
          stroke={palette.stroke}
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        {/* Subtle silk sheen diagonal crease */}
        <path
          d={`M${90 - neckHalf + 2} 54 L${90 + bladeHalf - 5} 122`}
          stroke={palette.accent}
          strokeWidth="1.25"
          strokeOpacity="0.65"
          strokeLinecap="round"
        />
        {/* Knot dimple */}
        <line x1="90" y1="40" x2="90" y2="52" stroke={palette.stroke} strokeWidth="1.2" strokeOpacity="0.55" />
      </svg>
    );
  }

  // 11c. Hat / Beanie / Cap (帽款)
  if (isAccCat && (subCat === '帽款' || /帽|冷帽|cap|beanie|hat/.test(nameLower))) {
    const isBeanie = /冷帽|針織帽|beanie/.test(nameLower);
    if (isBeanie) {
      return (
        <svg viewBox="36 36 108 100" fill="none" className={className} aria-label={item?.name}>
          <path
            d="M46 104 C46 58 64 42 90 42 C116 42 134 58 134 104 Z"
            fill={palette.fill}
            fillOpacity="0.38"
            stroke={palette.stroke}
            strokeWidth="1.8"
          />
          <rect
            x="42"
            y="96"
            width="96"
            height="28"
            rx="8"
            fill={palette.fill}
            fillOpacity="0.52"
            stroke={palette.stroke}
            strokeWidth="1.8"
          />
          <line x1="62" y1="98" x2="62" y2="122" stroke={palette.stroke} strokeWidth="1" strokeOpacity="0.4" />
          <line x1="76" y1="98" x2="76" y2="122" stroke={palette.stroke} strokeWidth="1" strokeOpacity="0.4" />
          <line x1="90" y1="98" x2="90" y2="122" stroke={palette.stroke} strokeWidth="1" strokeOpacity="0.4" />
          <line x1="104" y1="98" x2="104" y2="122" stroke={palette.stroke} strokeWidth="1" strokeOpacity="0.4" />
          <line x1="118" y1="98" x2="118" y2="122" stroke={palette.stroke} strokeWidth="1" strokeOpacity="0.4" />
        </svg>
      );
    }
    return (
      <svg viewBox="28 42 126 88" fill="none" className={className} aria-label={item?.name}>
        <path
          d="M46 96 C46 60 66 48 92 48 C118 48 134 62 134 96 Z"
          fill={palette.fill}
          fillOpacity="0.36"
          stroke={palette.stroke}
          strokeWidth="1.8"
        />
        <path
          d="M34 96 C58 92 122 92 148 106 C132 114 90 112 46 106 Z"
          fill={palette.fill}
          fillOpacity="0.5"
          stroke={palette.stroke}
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <circle cx="92" cy="48" r="3.5" fill={palette.stroke} />
      </svg>
    );
  }

  // 11d. Backpack (背囊)
  if (isBagCat && (subCat === '背囊' || /背囊|背包|backpack/.test(nameLower))) {
    return (
      <svg viewBox="38 24 104 134" fill="none" className={className} aria-label={item?.name}>
        <path d="M74 44 C74 30 106 30 106 44" stroke={palette.stroke} strokeWidth="1.8" strokeLinecap="round" />
        <rect
          x="44"
          y="44"
          width="92"
          height="108"
          rx="20"
          fill={palette.fill}
          fillOpacity="0.34"
          stroke={palette.stroke}
          strokeWidth="1.8"
        />
        <rect
          x="56"
          y="96"
          width="68"
          height="42"
          rx="8"
          fill={palette.fill}
          fillOpacity="0.46"
          stroke={palette.stroke}
          strokeWidth="1.5"
        />
        <line x1="64" y1="108" x2="116" y2="108" stroke={palette.stroke} strokeWidth="1.3" strokeOpacity="0.6" />
      </svg>
    );
  }

  // 12. Generic Editorial Bag / Crossbody / Tote (袋款 / 其他配飾)
  return (
    <svg viewBox="41 36 98 115" fill="none" className={className} aria-label={item?.name}>
      <path
        d="M66 66 C66 36 114 36 114 66"
        stroke={palette.stroke}
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <rect
        x="44"
        y="66"
        width="92"
        height="82"
        rx="4"
        fill={palette.fill}
        fillOpacity="0.28"
        stroke={palette.stroke}
        strokeWidth="1.8"
      />
      <line x1="44" y1="88" x2="136" y2="88" stroke={palette.stroke} strokeWidth="1.2" strokeOpacity="0.5" />
      <rect x="78" y="102" width="24" height="12" rx="1" stroke={palette.stroke} strokeWidth="1.2" />
    </svg>
  );
}
