import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/lib/**/*.{js,ts}', // cores das etiquetas ficam em lib
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        vinho: {
          DEFAULT: 'rgb(var(--c-vinho) / <alpha-value>)',
          dark: 'rgb(var(--c-vinho-dark) / <alpha-value>)',
          light: 'rgb(var(--c-vinho-light) / <alpha-value>)',
        },
        rosa: {
          DEFAULT: 'rgb(var(--c-rosa) / <alpha-value>)',
          light: 'rgb(var(--c-rosa-light) / <alpha-value>)',
          pale: 'rgb(var(--c-rosa-pale) / <alpha-value>)',
        },
        offwhite: 'rgb(var(--c-offwhite) / <alpha-value>)',
        creme: 'rgb(var(--c-creme) / <alpha-value>)',
        lima: 'rgb(var(--c-lima) / <alpha-value>)',
        'lima-texto': 'rgb(var(--c-lima-texto) / <alpha-value>)',
        tinta: '#2B2224',
        musgo: '#4F5A2B',
        papel: 'rgb(var(--c-papel) / <alpha-value>)',
      },
      fontFamily: {
        display: ['var(--f-display)'],
        body: ['var(--f-body)'],
        mao: ['Square Peg', 'cursive'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      boxShadow: {
        'card': '0 2px 8px rgba(90,26,43,0.08)',
        'card-hover': '0 8px 24px rgba(90,26,43,0.14)',
        'modal': '0 20px 60px rgba(0,0,0,0.25)',
      },
      borderRadius: {
        'xl': '12px',
        '2xl': '16px',
        '3xl': '24px',
      },
      animation: {
        'fade-in': 'fadeIn 0.3s ease-out',
        'slide-up': 'slideUp 0.3s ease-out',
        'slide-in': 'slideIn 0.25s ease-out',
      },
      keyframes: {
        fadeIn: { from: { opacity: '0' }, to: { opacity: '1' } },
        slideUp: { from: { opacity: '0', transform: 'translateY(12px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
        slideIn: { from: { opacity: '0', transform: 'translateX(-12px)' }, to: { opacity: '1', transform: 'translateX(0)' } },
      },
    },
  },
  plugins: [],
}

export default config
