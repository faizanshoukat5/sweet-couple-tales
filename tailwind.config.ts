import type { Config } from "tailwindcss";
import tailwindcssAnimate from "tailwindcss-animate";

export default {
	darkMode: ["class"],
	content: [
		"./pages/**/*.{ts,tsx}",
		"./components/**/*.{ts,tsx}",
		"./app/**/*.{ts,tsx}",
		"./src/**/*.{ts,tsx}",
	],
	prefix: "",
	theme: {
		container: {
			center: true,
			padding: '2rem',
			screens: {
				'2xl': '1400px'
			}
		},
		extend: {
			colors: {
				// rose + pink read CSS variables (defaults = Tailwind's own values; .theme-sunset in index.css swaps in warm tones)
				rose: {
					50: 'rgb(var(--rose-50) / <alpha-value>)',
					100: 'rgb(var(--rose-100) / <alpha-value>)',
					200: 'rgb(var(--rose-200) / <alpha-value>)',
					300: 'rgb(var(--rose-300) / <alpha-value>)',
					400: 'rgb(var(--rose-400) / <alpha-value>)',
					500: 'rgb(var(--rose-500) / <alpha-value>)',
					600: 'rgb(var(--rose-600) / <alpha-value>)',
					700: 'rgb(var(--rose-700) / <alpha-value>)',
					800: 'rgb(var(--rose-800) / <alpha-value>)',
					900: 'rgb(var(--rose-900) / <alpha-value>)',
					950: 'rgb(var(--rose-950) / <alpha-value>)',
				},
				pink: {
					50: 'rgb(var(--pink-50) / <alpha-value>)',
					100: 'rgb(var(--pink-100) / <alpha-value>)',
					200: 'rgb(var(--pink-200) / <alpha-value>)',
					300: 'rgb(var(--pink-300) / <alpha-value>)',
					400: 'rgb(var(--pink-400) / <alpha-value>)',
					500: 'rgb(var(--pink-500) / <alpha-value>)',
					600: 'rgb(var(--pink-600) / <alpha-value>)',
					700: 'rgb(var(--pink-700) / <alpha-value>)',
					800: 'rgb(var(--pink-800) / <alpha-value>)',
					900: 'rgb(var(--pink-900) / <alpha-value>)',
					950: 'rgb(var(--pink-950) / <alpha-value>)',
				},
				border: 'hsl(var(--border))',
				input: 'hsl(var(--input))',
				ring: 'hsl(var(--ring))',
				background: 'hsl(var(--background))',
				foreground: 'hsl(var(--foreground))',
				primary: {
					DEFAULT: 'hsl(var(--primary))',
					foreground: 'hsl(var(--primary-foreground))',
					glow: 'hsl(var(--primary-glow))'
				},
				secondary: {
					DEFAULT: 'hsl(var(--secondary))',
					foreground: 'hsl(var(--secondary-foreground))'
				},
				destructive: {
					DEFAULT: 'hsl(var(--destructive))',
					foreground: 'hsl(var(--destructive-foreground))'
				},
				muted: {
					DEFAULT: 'hsl(var(--muted))',
					foreground: 'hsl(var(--muted-foreground))'
				},
				accent: {
					DEFAULT: 'hsl(var(--accent))',
					foreground: 'hsl(var(--accent-foreground))'
				},
				popover: {
					DEFAULT: 'hsl(var(--popover))',
					foreground: 'hsl(var(--popover-foreground))'
				},
				card: {
					DEFAULT: 'hsl(var(--card))',
					foreground: 'hsl(var(--card-foreground))'
				},
				sidebar: {
					DEFAULT: 'hsl(var(--sidebar-background))',
					foreground: 'hsl(var(--sidebar-foreground))',
					primary: 'hsl(var(--sidebar-primary))',
					'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
					accent: 'hsl(var(--sidebar-accent))',
					'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
					border: 'hsl(var(--sidebar-border))',
					ring: 'hsl(var(--sidebar-ring))'
				}
			},
			borderRadius: {
				lg: 'var(--radius)',
				md: 'calc(var(--radius) - 2px)',
				sm: 'calc(var(--radius) - 4px)'
			},
			backgroundImage: {
				'gradient-romantic': 'var(--gradient-romantic)',
				'gradient-soft': 'var(--gradient-soft)',
				'gradient-hero': 'var(--gradient-hero)'
			},
			boxShadow: {
				'romantic': 'var(--shadow-romantic)',
				'soft': 'var(--shadow-soft)'
			},
			fontFamily: {
				'serif': ['Playfair Display', 'serif'],
				'sans': ['Inter', 'sans-serif']
			},
			keyframes: {
				'accordion-down': {
					from: {
						height: '0'
					},
					to: {
						height: 'var(--radix-accordion-content-height)'
					}
				},
				'accordion-up': {
					from: {
						height: 'var(--radix-accordion-content-height)'
					},
					to: {
						height: '0'
					}
				},
				'fade-in': {
					'0%': {
						opacity: '0',
						transform: 'translateY(20px)'
					},
					'100%': {
						opacity: '1',
						transform: 'translateY(0)'
					}
				},
				'heart-float': {
					'0%, 100%': {
						transform: 'translateY(0px) scale(1)'
					},
					'50%': {
						transform: 'translateY(-10px) scale(1.05)'
					}
				},
				'romantic-glow': {
					'0%, 100%': {
						opacity: '0.5'
					},
					'50%': {
						opacity: '0.8'
					}
				}
			},
			animation: {
				'accordion-down': 'accordion-down 0.2s ease-out',
				'accordion-up': 'accordion-up 0.2s ease-out',
				'fade-in': 'fade-in 0.6s ease-out',
				'heart-float': 'heart-float 3s ease-in-out infinite',
				'romantic-glow': 'romantic-glow 4s ease-in-out infinite'
			}
		}
	},
	plugins: [tailwindcssAnimate],
} satisfies Config;
