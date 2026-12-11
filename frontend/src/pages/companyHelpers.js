import { compactInr } from '../utils/format';

export { COMPANY_SIZE, COMPANY_STATUS } from '../utils/format';
export const compactInrSafe = (n) => (n ? compactInr(n) : '-');
