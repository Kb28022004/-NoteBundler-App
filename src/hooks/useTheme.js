import { useTheme as useThemeCtx } from '../context/ThemeContext';
import { darkTheme } from '../theme/Theme';

export default function useTheme() {
	try {
		const ctx = useThemeCtx();
		// Normalize: if a raw theme object was returned accidentally (no .theme),
		// wrap it so callers can safely destructure `{ theme }`.
		if (ctx && ctx.colors && !ctx.theme) {
			// Diagnostic log to help find incorrect usage/source
			try {
				// eslint-disable-next-line no-console
				console.warn('[useTheme] Normalizing raw theme object. Caller stack:', new Error().stack);
			} catch {}
			return { theme: ctx, isDarkMode: false, toggleTheme: () => {} };
		}
		return ctx;
	} catch (e) {
		// If ThemeProvider is not mounted yet or circular import happened,
		// return dark theme as a safe fallback to avoid showing light mode.
		try {
			// eslint-disable-next-line no-console
			console.warn('[useTheme] ThemeProvider missing or circular import. Using dark fallback. Error:', e && e.message, e && e.stack);
		} catch {}
		return {
			theme: darkTheme,
			isDarkMode: true,
			toggleTheme: () => {},
		};
	}
}
