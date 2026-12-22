import { savePendingRole, takePendingRole } from '@/lib/talent/pending-role';

const ID = '22222222-2222-4222-8222-222222222222';
const store = new Map<string, string>();

beforeAll(() => {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    },
  });
});
beforeEach(() => store.clear());
afterEach(() => jest.restoreAllMocks());

describe('pending role', () => {
  it('is handed back once', () => {
    savePendingRole(ID);
    expect(takePendingRole()).toBe(ID);
    expect(takePendingRole()).toBeNull();
  });

  it('ignores anything that is not a role id', () => {
    savePendingRole('../settings');
    expect(takePendingRole()).toBeNull();
  });

  it('expires after a day', () => {
    savePendingRole(ID);
    const later = Date.now() + 86_400_001;
    jest.spyOn(Date, 'now').mockReturnValue(later);
    expect(takePendingRole()).toBeNull();
  });
});
