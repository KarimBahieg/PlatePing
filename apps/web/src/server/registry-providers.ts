import { isSimulation } from './env';

/**
 * Method 1 — authorized registration-data providers.
 *
 * THERE IS NO PUBLIC GLOBAL PLATE REGISTRY and none is assumed. A real adapter must be written per jurisdiction,
 * only where access is legally available and contractually granted (e.g. a government e-service, an insurer API,
 * or a licensed data provider), and it must confirm a CLAIM ("this person is the registered keeper of this plate")
 * rather than return personal data. Until configured, jurisdictions with `registryProvider: null` simply do not
 * offer this method.
 */
export interface RegistryProvider {
  readonly name: string;
  isConfigured(): boolean;
  verify(input: { jurisdiction: string; plate: string; claimantName: string }): Promise<{ verified: boolean; reference?: string; reason?: string }>;
}

/** Simulation only. Confirms a tiny list of FICTIONAL plates so the registry path can be demonstrated locally. */
class SimulatedRegistry implements RegistryProvider {
  readonly name = 'simulated';
  isConfigured() { return isSimulation(); }
  async verify({ jurisdiction, plate }: { jurisdiction: string; plate: string }) {
    const known = jurisdiction === 'ZZ' && ['DEMO100', 'DEMO200', 'DEMO300'].includes(plate);
    return known ? { verified: true, reference: `sim-registry:${plate}` } : { verified: false, reason: 'not_found_in_simulated_registry' };
  }
}

const PROVIDERS: Record<string, RegistryProvider> = { simulated: new SimulatedRegistry() };
export const getRegistryProvider = (name: string | null): RegistryProvider | null => (name ? PROVIDERS[name] ?? null : null);
export const registerRegistryProvider = (p: RegistryProvider) => { PROVIDERS[p.name] = p; };
