/** The released files the install pages of this version link to. */
import { github } from '../../data/site';

const engine = '0.5.0';
const studio = '0.5.1';

const engineFiles = `${github}/assembly-engine/releases/download/ae-${engine}`;

export const installEngine = `curl -fsSL ${engineFiles}/install.sh | sh`;
export const syncMod = `${engineFiles}/assembly-sync-mc1.20.1-${engine}.jar`;
export const studioForMac = `${github}/assembly-studio/releases/download/studio-${studio}/Assembly-Studio-${studio}-macos-arm64.dmg`;
