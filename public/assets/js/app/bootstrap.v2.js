// Βιβλικό Κουίζ — instantiate after all feature modules are registered.
if (!window.BibleQuizApp) throw new Error("BibleQuizApp core was not loaded.");
window.app = new window.BibleQuizApp();
