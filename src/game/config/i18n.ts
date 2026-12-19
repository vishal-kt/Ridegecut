import type { LanguageCode } from './gameConfig';

export interface Translations {
  startRun: string;
  rideAgain: string;
  nextCourse: string;
  resume: string;
  restart: string;
  mainMenu: string;
  settings: string;
  controls: string;
  credits: string;
  close: string;
  paused: string;
  finished: string;
  crashed: string;
  respawning: string;
  checkpoint: string;
  offTrack: string;
  speed: string;
  distance: string;
  time: string;
  bestTime: string;
  crashes: string;
  splits: string;
  medal: string;
  leaderboard: string;
  noRuns: string;
  course: string;
  mode: string;
  assisted: string;
  manual: string;
  difficulty: string;
  normal: string;
  pro: string;
  graphics: string;
  audio: string;
  volume: string;
  mute: string;
  sensitivity: string;
  cameraShake: string;
  mouseSteer: string;
  minimap: string;
  touchControls: string;
  telemetry: string;
  penalty: string;
  language: string;
  go: string;
  newBest: string;
  cameraMode: string;
  firstPerson: string;
  thirdPerson: string;
  speedUnit: string;
  controlHint: string;
  webglUnavailable: string;
  webglHint: string;
}

const EN: Translations = {
  startRun: 'Start Run',
  rideAgain: 'Ride Again',
  nextCourse: 'Next Course',
  resume: 'Resume',
  restart: 'Restart',
  mainMenu: 'Main Menu',
  settings: 'Settings',
  controls: 'Controls',
  credits: 'Credits',
  close: 'Close',
  paused: 'Paused',
  finished: 'Run Complete',
  crashed: 'Crash',
  respawning: 'Returning to checkpoint',
  checkpoint: 'Checkpoint',
  offTrack: 'Off Track',
  speed: 'KM/H',
  distance: 'DIST',
  time: 'TIME',
  bestTime: 'Best',
  crashes: 'Crashes',
  splits: 'Splits',
  medal: 'Medal',
  leaderboard: 'Local Best Runs',
  noRuns: 'Complete a run to log a time.',
  course: 'Course',
  mode: 'Riding Mode',
  assisted: 'Assisted',
  manual: 'Manual',
  difficulty: 'Difficulty',
  normal: 'Normal',
  pro: 'Pro',
  graphics: 'Graphics',
  audio: 'Audio',
  volume: 'Volume',
  mute: 'Mute',
  sensitivity: 'Steering Sensitivity',
  cameraShake: 'Camera Shake',
  mouseSteer: 'Mouse Analog Steering',
  minimap: 'Show Minimap',
  touchControls: 'Touch Controls',
  telemetry: 'Physics Telemetry (F3)',
  penalty: 'Crash Time Penalty',
  language: 'Language',
  go: 'GO',
  newBest: 'New Personal Best',
  cameraMode: 'Camera View',
  firstPerson: 'First-Person',
  thirdPerson: 'Third-Person',
  speedUnit: 'Speed Units',
  controlHint: 'W/↑ Pedal · S/↓ Brake · A/D Steer · Space Hop · C Camera · R Restart · Esc Pause',
  webglUnavailable: 'WebGL is unavailable',
  webglHint: 'Enable hardware acceleration or try a current version of Chrome, Edge, or Firefox to ride Ridgecut.',
};

const ES: Translations = {
  ...EN,
  startRun: 'Iniciar Bajada',
  rideAgain: 'Repetir',
  nextCourse: 'Siguiente Pista',
  resume: 'Continuar',
  restart: 'Reiniciar',
  mainMenu: 'Menú Principal',
  settings: 'Ajustes',
  controls: 'Controles',
  credits: 'Créditos',
  close: 'Cerrar',
  paused: 'Pausa',
  finished: 'Meta',
  crashed: 'Caída',
  respawning: 'Volviendo al control',
  checkpoint: 'Control',
  offTrack: 'Fuera de Pista',
  time: 'TIEMPO',
  bestTime: 'Récord',
  crashes: 'Caídas',
  splits: 'Parciales',
  medal: 'Medalla',
  course: 'Pista',
  mode: 'Modo',
  assisted: 'Asistido',
  manual: 'Manual',
  graphics: 'Gráficos',
  audio: 'Audio',
  volume: 'Volumen',
  mute: 'Silenciar',
  sensitivity: 'Sensibilidad',
  cameraShake: 'Vibración',
  language: 'Idioma',
  go: 'YA',
  newBest: 'Nuevo Récord',
  controlHint: 'W/↑ Pedal · S/↓ Freno · A/D Girar · Espacio Salto · R Reiniciar · Esc Pausa',
};

const FR: Translations = {
  ...EN,
  startRun: 'Démarrer',
  rideAgain: 'Recommencer',
  nextCourse: 'Piste Suivante',
  resume: 'Reprendre',
  restart: 'Relancer',
  mainMenu: 'Menu Principal',
  settings: 'Paramètres',
  controls: 'Contrôles',
  credits: 'Crédits',
  close: 'Fermer',
  paused: 'Pause',
  finished: 'Arrivée',
  crashed: 'Chute',
  respawning: 'Retour au point de contrôle',
  checkpoint: 'Point',
  offTrack: 'Hors-piste',
  time: 'TEMPS',
  bestTime: 'Record',
  crashes: 'Chutes',
  splits: 'Intermédiaires',
  medal: 'Médaille',
  course: 'Piste',
  mode: 'Mode',
  assisted: 'Assisté',
  manual: 'Manuel',
  graphics: 'Graphismes',
  audio: 'Audio',
  volume: 'Volume',
  mute: 'Muet',
  sensitivity: 'Sensibilité',
  cameraShake: 'Secousses',
  language: 'Langue',
  go: 'GO',
  newBest: 'Nouveau Record',
  controlHint: 'W/↑ Pédaler · S/↓ Freiner · A/D Tourner · Espace Saut · R Relancer · Esc Pause',
};

const DE: Translations = {
  ...EN,
  startRun: 'Starten',
  rideAgain: 'Nochmal',
  nextCourse: 'Nächste Strecke',
  resume: 'Weiter',
  restart: 'Neustart',
  mainMenu: 'Hauptmenü',
  settings: 'Einstellungen',
  controls: 'Steuerung',
  credits: 'Credits',
  close: 'Schließen',
  paused: 'Pause',
  finished: 'Ziel erreicht',
  crashed: 'Sturz',
  respawning: 'Zurück zum Checkpoint',
  checkpoint: 'Checkpoint',
  offTrack: 'Abseits',
  time: 'ZEIT',
  bestTime: 'Bestzeit',
  crashes: 'Stürze',
  splits: 'Zwischenzeiten',
  medal: 'Medaille',
  course: 'Strecke',
  mode: 'Fahrmodus',
  assisted: 'Assistiert',
  manual: 'Manuell',
  graphics: 'Grafik',
  audio: 'Audio',
  volume: 'Lautstärke',
  mute: 'Stumm',
  sensitivity: 'Lenkempfindlichkeit',
  cameraShake: 'Kamerawackeln',
  language: 'Sprache',
  go: 'LOS',
  newBest: 'Neue Bestzeit',
  controlHint: 'W/↑ Treten · S/↓ Bremse · A/D Lenken · Leertaste Sprung · R Neustart · Esc Pause',
};

const TRANSLATIONS: Record<LanguageCode, Translations> = {
  en: EN,
  es: ES,
  fr: FR,
  de: DE,
};

export function getTranslations(lang: LanguageCode): Translations {
  return TRANSLATIONS[lang] ?? EN;
}
