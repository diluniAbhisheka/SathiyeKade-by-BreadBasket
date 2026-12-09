import React from 'react';

interface GroceryBagLogoProps {
  className?: string;
  size?: number;
}

export const GroceryBagLogo: React.FC<GroceryBagLogoProps> = ({ className = '', size = 110 }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 140 140"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* Soft Ground Shadow */}
      <ellipse cx="70" cy="126" rx="46" ry="8" fill="#DFD2BD" fillOpacity="0.75" />

      {/* ===================== PRODUCE INSIDE & OVERFLOWING ===================== */}

      {/* 1. Deep Green Leafy Vegetable / Gotukola / Celery Greens (Background Foliage) */}
      <g opacity="0.95">
        {/* Left tall leafy stalks */}
        <path
          d="M48 24 C43 14, 50 6, 52 4 C54 8, 54 16, 50 24 Z"
          fill="#1B4332"
        />
        <path
          d="M42 28 C34 20, 36 12, 38 10 C41 14, 43 20, 44 28 Z"
          fill="#2D6A4F"
        />
        <path
          d="M55 26 C58 14, 65 10, 68 8 C66 14, 63 22, 58 28 Z"
          fill="#40916C"
        />
        <path
          d="M38 34 C28 28, 28 18, 30 16 C34 19, 37 26, 40 34 Z"
          fill="#52B788"
        />

        {/* Right leafy greens */}
        <path
          d="M86 28 C92 18, 100 16, 103 15 C101 21, 96 28, 90 32 Z"
          fill="#1B4332"
        />
        <path
          d="M92 34 C100 26, 107 26, 110 26 C107 32, 101 37, 95 38 Z"
          fill="#2D6A4F"
        />
        <path
          d="M82 22 C86 12, 94 8, 97 7 C96 13, 91 20, 85 24 Z"
          fill="#40916C"
        />
      </g>

      {/* 2. Nuwara Eliya Fresh Orange Carrots (Peeking Out) */}
      <g transform="rotate(-15 48 38)">
        {/* Carrot green leafy tuft */}
        <path d="M48 10 C46 4, 50 2, 51 1 C52 4, 52 8, 50 12 Z" fill="#2D6A4F" />
        <path d="M51 11 C54 5, 58 4, 60 3 C58 7, 56 11, 53 13 Z" fill="#40916C" />
        <path d="M47 12 C42 8, 40 5, 39 4 C41 7, 44 10, 48 13 Z" fill="#52B788" />
        {/* Carrot root body */}
        <path
          d="M46 14 C50 14, 55 16, 54 22 L51 46 C50 49, 47 49, 46 46 L43 22 C42 17, 44 14, 46 14 Z"
          fill="#E76F51"
        />
        <path d="M46 22 H51" stroke="#D95D39" strokeWidth="1.2" strokeLinecap="round" />
        <path d="M45 28 H50" stroke="#D95D39" strokeWidth="1.2" strokeLinecap="round" />
        <path d="M46 35 H49" stroke="#D95D39" strokeWidth="1.2" strokeLinecap="round" />
      </g>

      {/* 3. Purple Ceylon Brinjal (Eggplant) */}
      <g transform="rotate(18 100 45)">
        {/* Body */}
        <path
          d="M94 28 C90 28, 86 33, 86 40 C86 48, 91 56, 96 56 C101 56, 105 48, 105 40 C105 33, 100 28, 94 28 Z"
          fill="#582C4D"
        />
        <ellipse cx="92" cy="38" rx="3" ry="8" transform="rotate(-15 92 38)" fill="#8A4E7A" fillOpacity="0.4" />
        {/* Green Calyx / Stem */}
        <path
          d="M94 28 L94 22 M94 28 L89 25 M94 28 L99 25 M94 28 L91 30 M94 28 L97 30"
          stroke="#2D6A4F"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <circle cx="94" cy="28" r="2" fill="#1B4332" />
      </g>

      {/* 4. Ripe Yellow Ceylon Bananas Bunch (Center Prominent) */}
      <g id="banana-bunch">
        {/* Banana 1 (Left Curve) */}
        <path
          d="M60 22 C65 24, 73 30, 75 42 C72 43, 64 36, 58 30 C56 28, 56 24, 60 22 Z"
          fill="#E5A912"
        />
        {/* Banana 2 (Center Arc) */}
        <path
          d="M68 20 C75 22, 85 30, 86 44 C82 45, 74 38, 66 30 C64 27, 65 22, 68 20 Z"
          fill="#F4C430"
        />
        {/* Banana 3 (Top Highlight) */}
        <path
          d="M74 24 C80 26, 88 33, 90 44 C87 45, 80 39, 74 33 C72 30, 72 26, 74 24 Z"
          fill="#FFE066"
        />
        {/* Banana green top stalk tips */}
        <path
          d="M60 22 L58 19 L63 20 Z"
          fill="#70A035"
        />
        <path
          d="M68 20 L67 17 L72 18 Z"
          fill="#70A035"
        />
        {/* Banana brown flower tips */}
        <circle cx="75" cy="42" r="1.2" fill="#583A14" />
        <circle cx="86" cy="44" r="1.2" fill="#583A14" />
        <circle cx="90" cy="44" r="1.2" fill="#583A14" />
        {/* Soft banana rib lines */}
        <path
          d="M66 22 C73 25, 80 32, 82 42"
          stroke="#D48F06"
          strokeWidth="1"
          strokeLinecap="round"
        />
      </g>

      {/* 5. Fresh Coconut Peeking Out (Left Front) */}
      <g>
        {/* Outer brown husk */}
        <circle cx="48" cy="54" r="15" fill="#6F4420" />
        <circle cx="47" cy="53" r="13.5" fill="#84542B" />
        {/* 3 Coconut germ eyes */}
        <circle cx="44" cy="50" r="1.8" fill="#3D230F" />
        <circle cx="49" cy="50" r="1.8" fill="#3D230F" />
        <circle cx="46.5" cy="54.5" r="1.8" fill="#3D230F" />
        {/* Subtle fiber hatch texture */}
        <path d="M40 50 C42 54, 42 58, 41 62" stroke="#5C381B" strokeWidth="0.8" strokeLinecap="round" />
        <path d="M53 48 C55 52, 54 56, 52 60" stroke="#5C381B" strokeWidth="0.8" strokeLinecap="round" />
      </g>

      {/* 6. Ripe Red Ceylon Vine Tomato (Right Front) */}
      <g>
        {/* Tomato Body */}
        <circle cx="91" cy="53" r="14.5" fill="#8B3A2B" />
        <circle cx="91" cy="53" r="14.5" fill="url(#produce_tomato_grad)" />
        {/* Glossy light reflection */}
        <ellipse cx="87" cy="48" rx="4" ry="2.2" transform="rotate(-30 87 48)" fill="#FFFFFF" fillOpacity="0.4" />
        {/* Green star calyx & stem */}
        <path
          d="M91 38 L93 32 M91 38 L86 34 M91 38 L96 35 M91 38 L88 41 M91 38 L94 41"
          stroke="#2D6A4F"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <circle cx="91" cy="38" r="1.8" fill="#1B4332" />
      </g>

      {/* 7. Spicy Fresh Red & Green Chili Peppers */}
      <g transform="rotate(-25 66 52)">
        {/* Red Chili */}
        <path
          d="M62 42 C64 42, 68 44, 67 48 C65 54, 61 60, 58 64 C57 65, 56 64, 57 63 C58 59, 60 52, 61 46 C61 43, 61 42, 62 42 Z"
          fill="#C85200"
        />
        <circle cx="62" cy="42" r="1.2" fill="#2D6A4F" />
      </g>

      {/* ===================== TRADITIONAL BROWN KRAFT GROCERY BAG ===================== */}

      {/* Bag Body Back Inner Fold Shadow */}
      <path
        d="M26 56 L30 60 L110 60 L114 56 Z"
        fill="#9A693C"
      />

      {/* Kraft Paper Bag Front */}
      {/* Main Bag Facade */}
      <path
        d="M28 58 L37 121 C37.5 124, 40 126, 43 126 L97 126 C100 126, 102.5 124, 103 121 L112 58 Z"
        fill="#C89666"
      />

      {/* Shading on Right Side of Bag (Depth Dimension) */}
      <path
        d="M88 58 L92 126 L97 126 C100 126, 102.5 124, 103 121 L112 58 Z"
        fill="#B47F4E"
      />

      {/* Left Pinch Corner Shading */}
      <path
        d="M28 58 L37 121 C37.3 123, 38.5 124.5, 40 125 L34 58 Z"
        fill="#BC8756"
        fillOpacity="0.6"
      />

      {/* Traditional Serrated / Zig-Zag Paper Top Rim */}
      <path
        d="M28 58 L32 61 L36 58 L40 61 L44 58 L48 61 L52 58 L56 61 L60 58 L64 61 L68 58 L72 61 L76 58 L80 61 L84 58 L88 61 L92 58 L96 61 L100 58 L104 61 L108 58 L112 58 L111 63 L29 63 Z"
        fill="#AB7646"
      />

      {/* Center Vertical Paper Fold Crease Line */}
      <path
        d="M70 63 L70 126"
        stroke="#9B683B"
        strokeWidth="1.5"
        strokeDasharray="3 3"
        strokeLinecap="round"
      />

      {/* Diagonal Bottom Pinch Lines of Kraft Bag */}
      <path
        d="M37 121 L53 110 L87 110 L103 121"
        stroke="#9B683B"
        strokeWidth="1.5"
        strokeLinecap="round"
        fill="none"
      />

      {/* Cutout Oval Grip Handle (Traditional Kraft Bag Handle) */}
      <path
        d="M57 74 C57 69, 62 67, 70 67 C78 67, 83 69, 83 74 C83 79, 78 81, 70 81 C62 81, 57 79, 57 74 Z"
        fill="#7F5027"
        fillOpacity="0.4"
      />
      <path
        d="M59 74 C59 70, 63 68.5, 70 68.5 C77 68.5, 81 70, 81 74 C81 78, 77 79.5, 70 79.5 C63 79.5, 59 78, 59 74 Z"
        fill="#FAF9F5"
        fillOpacity="0.95"
      />

      {/* Subtle Brick-Red Ceylon Leaf Emblem on Paper Bag Face */}
      <g transform="translate(0, 7)">
        <path
          d="M70 88 C65 82, 64 91, 70 96 C76 91, 75 82, 70 88 Z"
          fill="#8B3A2B"
          fillOpacity="0.85"
        />
        <path
          d="M70 89 L70 95"
          stroke="#C89666"
          strokeWidth="0.8"
          strokeLinecap="round"
        />
      </g>

      {/* Small subtle stars/dots on the bag */}
      <circle cx="50" cy="98" r="1.2" fill="#8B3A2B" fillOpacity="0.4" />
      <circle cx="90" cy="98" r="1.2" fill="#8B3A2B" fillOpacity="0.4" />

      {/* Gradients */}
      <defs>
        <radialGradient id="produce_tomato_grad" cx="87" cy="48" r="15" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#C85200" />
          <stop offset="100%" stopColor="#8B3A2B" />
        </radialGradient>
      </defs>
    </svg>
  );
};
