import type { Config } from 'tailwindcss';
import tailwindcssAnimate from 'tailwindcss-animate';

const config: Config = {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
        serif: ['"Source Serif 4"', 'ui-serif', 'Georgia', 'serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      colors: {
        border: 'hsl(var(--border))',
        input: 'hsl(var(--input))',
        ring: 'hsl(var(--ring))',
        background: 'hsl(var(--background))',
        foreground: 'hsl(var(--foreground))',
        primary: {
          DEFAULT: 'hsl(var(--primary))',
          foreground: 'hsl(var(--primary-foreground))',
          hover: '#256B4C',
        },
        secondary: {
          DEFAULT: 'hsl(var(--secondary))',
          foreground: 'hsl(var(--secondary-foreground))',
        },
        destructive: {
          DEFAULT: 'hsl(var(--destructive))',
          foreground: 'hsl(var(--destructive-foreground))',
        },
        muted: {
          DEFAULT: 'hsl(var(--muted))',
          foreground: 'hsl(var(--muted-foreground))',
        },
        accent: {
          DEFAULT: 'hsl(var(--accent))',
          foreground: 'hsl(var(--accent-foreground))',
        },
        popover: {
          DEFAULT: 'hsl(var(--popover))',
          foreground: 'hsl(var(--popover-foreground))',
        },
        card: {
          DEFAULT: 'hsl(var(--card))',
          foreground: 'hsl(var(--card-foreground))',
        },
        surface: {
          subtle: '#F8FAF7',
        },
        brand: {
          tint: '#E6F1EB',
          highlight: '#CFE4D8',
        },
        rail: {
          DEFAULT: '#162A22',
          surface: '#1F382E',
          elevated: '#274539',
          ink: '#F5F9F4',
          muted: '#9EB8AC',
        },
        panel: {
          muted: '#F5F8F6',
        },
        pastel: {
          sage: '#E3F1E8',
          sky: '#DFECF5',
          butter: '#FBF0C4',
          lavender: '#ECE3F3',
        },
        ink: {
          primary: '#37352F',
          secondary: '#504E49',
          muted: '#6B6A65',
        },
        status: {
          routeBg: '#DBEDDB',
          routeText: '#1C6B3A',
          routeBorder: '#BFE0C5',
          cautionBg: '#FBF3DB',
          cautionText: '#7A5A12',
          cautionBorder: '#EFE0B0',
          dangerBg: '#FBE9E7',
          dangerText: '#9E2A2B',
          dangerBorder: '#F4C7C3',
          infoBg: '#E3F2F9',
          infoText: '#1D5B79',
          infoBorder: '#C3E0EE',
          plainBg: '#EFEFED',
          plainText: '#4B4A47',
          plainBorder: '#DFDFDC',
        },
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 6px)',
      },
      boxShadow: {
        'surface-1': '0 1px 2px rgba(30, 40, 35, 0.04)',
        'surface-2':
          '0 14px 30px -14px rgba(30, 40, 35, 0.14), 0 2px 6px -2px rgba(30, 40, 35, 0.05)',
        'brand-glow':
          'inset 0 1px 0 rgba(255, 255, 255, 0.28), 0 10px 24px -10px rgba(46, 125, 91, 0.65)',
      },
    },
  },
  plugins: [tailwindcssAnimate],
};

export default config;

