// src/settings/settingsStore.ts
import { writable } from "svelte/store";

// Define the interface for your settings
export interface AppSettings {
    hideMenu: { enabled: boolean };
    showObjInfo: { enabled: boolean };
    disableBG: { enabled: boolean };
    disableObjectOutline: { enabled: boolean };
    placeTimer: number;
    deleteTimer: number;
    musicVolume: { enabled: boolean };
    hideGround: { enabled: boolean };
    hideDecoObjects: { enabled: boolean };
    showDanger: { enabled: boolean };
    showTooltips: { enabled: boolean };
    showDeletion: { enabled: boolean };
}

// This is the single source of truth for DEFAULT settings
const defaultSettings: AppSettings = {
    hideMenu: { enabled: false },
    showObjInfo: { enabled: true },
    disableBG: { enabled: false },
    disableObjectOutline: { enabled: false },
    placeTimer: 5,
    deleteTimer: 5,
    musicVolume: { enabled: true },
    hideGround: { enabled: false },
    hideDecoObjects: { enabled: false },
    showDanger: { enabled: true },
    showTooltips: { enabled: true },
    showDeletion: { enabled: true },
};

// --- FIX: Load initial state directly into the writable store's constructor ---
// This ensures that when any component imports `settings`, it already has
// either the localStorage values or the full default set.
const loadInitialSettings = (): AppSettings => {
    if (typeof window === 'undefined') {
        return defaultSettings; // Server-side rendering, return defaults
    }

    const storedSettingsString = localStorage.getItem('appSettings');
    if (storedSettingsString) {
        try {
            const storedSettings = JSON.parse(storedSettingsString);
            // Merge stored settings with default settings to ensure all properties exist
            // and new defaults are applied if not in localStorage.
            return { ...defaultSettings, ...storedSettings };
        } catch (e) {
            console.error("Failed to parse appSettings from localStorage, using default settings.", e);
            return defaultSettings; // Fallback to complete default settings
        }
    }
    return defaultSettings; // No settings in localStorage, use defaults
};

export const settings = writable<AppSettings>(loadInitialSettings());
// --- END FIX ---


// Subscribe to changes and save to localStorage (only client-side)
if (typeof window !== 'undefined') {
    settings.subscribe(value => {
        localStorage.setItem('appSettings', JSON.stringify(value));
    });
}
