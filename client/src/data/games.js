const gameEntries = [
  { id: 'game1-felix', slug: 'wreck-it-ralph-fix-it-felix', title: 'Wreck-It Ralph / Fix-It Felix', description: 'Choose Ralph or Felix and climb the building while dodging hazards.', thumbnail_url: '/assets/lobby/thumbnails/thumb_01_felix.png', theme: 'Classic Arcade Action', mechanics: 'Choose Ralph or Felix and climb the building while dodging hazards.' },
  { id: 'game2-sweeper', slug: 'spectral-sweeper', title: 'Spectral Sweeper', description: 'Collect residual energy while avoiding shadow entities.', thumbnail_url: '/assets/lobby/thumbnails/thumb_02_sweeper.png', theme: 'Paranormal Investigation', mechanics: 'Collect residual energy while avoiding shadow entities.' },
  { id: 'game3-minotaur', slug: 'labyrinth-of-the-minotaur', title: 'Labyrinth of the Minotaur', description: 'Guide a growing thread of light through a cursed maze.', thumbnail_url: '/assets/lobby/thumbnails/thumb_03_minotaur.png', theme: 'Greek Mythology', mechanics: 'Guide a growing thread of light through a cursed maze.' },
  { id: 'game4-frequency-tuner', slug: 'frequency-tuner', title: 'Frequency Tuner', description: 'Time your taps to lock a spirit signal.', thumbnail_url: '/assets/lobby/thumbnails/thumb_04_tuner.png', theme: 'Tech & Ghost Hunting', mechanics: 'Time your taps to lock a spirit signal.' },
  { id: 'game5-astro-miner', slug: 'astro-miner', title: 'Astro-Miner', description: 'Defend a drilling rig from debris and alien parasites.', thumbnail_url: '/assets/lobby/thumbnails/thumb_05_astrominer.png', theme: 'Deep Space Survival', mechanics: 'Defend a drilling rig from debris and alien parasites.' },
  { id: 'game6-evp-catcher', slug: 'evp-catcher', title: 'EVP Catcher', description: 'Cross a poltergeist-infested room and place recorders.', thumbnail_url: '/assets/lobby/thumbnails/thumb_06_evpcatcher.png', theme: 'Supernatural Hotspot', mechanics: 'Cross a poltergeist-infested room and place recorders.' },
  { id: 'game7-block-builder', slug: 'block-builders-quest', title: "Block Builder's Quest", description: 'Arrange falling blocks to build a bridge over lava.', thumbnail_url: '/assets/lobby/thumbnails/thumb_07_blockbuilder.png', theme: 'Voxel Adventure', mechanics: 'Arrange falling blocks to build a bridge over lava.' },
  { id: 'game8-crypto-hacker', slug: 'crypto-hacker', title: 'Crypto-Hacker', description: 'Break through a firewall and retrieve hidden files.', thumbnail_url: '/assets/lobby/thumbnails/thumb_08_cryptohacker.png', theme: 'Cyber Security', mechanics: 'Break through a firewall and retrieve hidden files.' },
  { id: 'game9-yokai-tower', slug: 'yokai-tower', title: 'Yokai Tower', description: 'Drop swinging talismans to build a seal tower.', thumbnail_url: '/assets/lobby/thumbnails/thumb_09_yokaitower.png', theme: 'Japanese Mythology', mechanics: 'Drop swinging talismans to build a seal tower.' },
  { id: 'game10-neon-drift', slug: 'neon-drift', title: 'Neon Drift', description: 'Dodge traffic and keep your hover-car cooled.', thumbnail_url: '/assets/lobby/thumbnails/thumb_10_neondrift.png', theme: 'Cyberpunk Cityscape', mechanics: 'Dodge traffic and keep your hover-car cooled.' },
  { id: 'game11-phantom-defense', slug: 'phantom-defense', title: 'Phantom Defense', description: 'Place defenses to stop entities reaching the core.', thumbnail_url: '/assets/lobby/thumbnails/thumb_11_phantomdefense.png', theme: 'Ghost Eradication', mechanics: 'Place defenses to stop entities reaching the core.' },
  { id: 'game12-relic-hunter', slug: 'relic-hunter', title: 'Relic Hunter', description: 'Dig through terrain and drop boulders on monsters.', thumbnail_url: '/assets/lobby/thumbnails/thumb_12_relichunter.png', theme: 'Ancient Excavation', mechanics: 'Dig through terrain and drop boulders on monsters.' },
  { id: 'game13-glitch-runner', slug: 'glitch-runner', title: 'Glitch Runner', description: 'Run, jump, and slide to outrun deletion.', thumbnail_url: '/assets/lobby/thumbnails/thumb_13_glitchrunner.png', theme: 'Corrupted Mainframe', mechanics: 'Run, jump, and slide to outrun deletion.' },
  { id: 'game14-galactic-delivery', slug: 'galactic-delivery', title: 'Galactic Delivery', description: 'Land a fragile cargo ship with precision.', thumbnail_url: '/assets/lobby/thumbnails/thumb_14_galacticdelivery.png', theme: 'Sci-Fi Logistics', mechanics: 'Land a fragile cargo ship with precision.' },
  { id: 'game15-poltergeist-ping', slug: 'poltergeist-ping', title: 'Poltergeist Ping', description: 'Bounce the orb while gravity shifts unpredictably.', thumbnail_url: '/assets/lobby/thumbnails/thumb_15_poltergeistping.png', theme: 'Haunted Physics', mechanics: 'Bounce the orb while gravity shifts unpredictably.' },
  { id: 'game16-chrono-sniper', slug: 'chrono-sniper', title: 'Chrono-Sniper', description: 'Click timeline anomalies before they vanish.', thumbnail_url: '/assets/lobby/thumbnails/thumb_16_chronosniper.png', theme: 'Time Travel', mechanics: 'Click timeline anomalies before they vanish.' },
  { id: 'game17-slime-survivor', slug: 'slime-survivor', title: 'Slime Survivor', description: 'Auto-fire at expanding hordes and upgrade through gems.', thumbnail_url: '/assets/lobby/thumbnails/thumb_17_slimesurvivor.png', theme: 'Alchemy Lab', mechanics: 'Auto-fire at expanding hordes and upgrade through gems.' },
  { id: 'game18-mythic-descent', slug: 'mythic-descent', title: 'Mythic Descent', description: 'Jump upward through runes and avoid falling back down.', thumbnail_url: '/assets/lobby/thumbnails/thumb_18_mythicdescent.png', theme: 'Underworld Escape', mechanics: 'Jump upward through runes and avoid falling back down.' },
  { id: 'game19-shadow-jumper', slug: 'shadow-jumper', title: 'Shadow Jumper', description: 'Leap across disappearing platforms to gather light.', thumbnail_url: '/assets/lobby/thumbnails/thumb_19_shadowjumper.png', theme: 'Monochrome Dimension', mechanics: 'Leap across disappearing platforms to gather light.' },
  { id: 'game20-alchemists-cauldron', slug: 'alchemists-cauldron', title: "Alchemist's Cauldron", description: 'Aim potion shots and match colors to clear the screen.', thumbnail_url: '/assets/lobby/thumbnails/thumb_20_alchemistcauldron.png', theme: 'Magic Brewing', mechanics: 'Aim potion shots and match colors to clear the screen.' }
];

// flip to 'ready' when a game ships
const readyGameIds = new Set([
  'game1-felix',
  'game2-sweeper',
  'game3-minotaur',
  'game4-frequency-tuner'
]);

export const games = gameEntries.map((game) => ({
  ...game,
  status: readyGameIds.has(game.id) ? 'ready' : 'coming-soon'
}));

export function findGame(identifier) {
  return games.find((game) => game.slug === identifier || game.id === identifier);
}
