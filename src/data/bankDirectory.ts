import { DepotAppState, OnlinePaymentConfig } from '../types/depot';

export const WEBSITE_BASE_URL = 'https://netaichandroroy-droid.github.io/Netai-/';

export interface BankDirectoryItem {
  bnName: string;
  enName: string;
  shortCode: string;
  isMobileBanking: boolean;
  searchAliases: string;
  category: 'CASH' | 'MFS' | 'BANK';
}

export const CASH_OPTIONS: BankDirectoryItem[] = [
  {
    bnName: 'Cash',
    enName: 'Cash',
    shortCode: 'CASH',
    isMobileBanking: false,
    searchAliases: 'cash hand cash deposit',
    category: 'CASH',
  },
];

export const MOBILE_BANKING_OPTIONS: BankDirectoryItem[] = [
  {
    bnName: 'Nagad',
    enName: 'Nagad',
    shortCode: 'NAGAD',
    isMobileBanking: true,
    searchAliases: 'nogod nagad mfs',
    category: 'MFS',
  },
  {
    bnName: 'bKash',
    enName: 'bKash',
    shortCode: 'BKASH',
    isMobileBanking: true,
    searchAliases: 'bikash bkash mfs',
    category: 'MFS',
  },
  {
    bnName: 'Rocket',
    enName: 'Rocket',
    shortCode: 'ROCKET',
    isMobileBanking: true,
    searchAliases: 'rocket dbbl mfs',
    category: 'MFS',
  },
  {
    bnName: 'Upay',
    enName: 'Upay',
    shortCode: 'UPAY',
    isMobileBanking: true,
    searchAliases: 'upay ucb mfs',
    category: 'MFS',
  },
];

const BANK_TUPLES: Array<[string, string]> = [
  ['Sonali Bank PLC', 'SONALI'],
  ['Janata Bank PLC', 'JANATA'],
  ['Agrani Bank PLC', 'AGRANI'],
  ['Rupali Bank PLC', 'RUPALI'],
  ['Bangladesh Krishi Bank', 'BKB'],
  ['RAKUB', 'RAKUB'],
  ['BASIC Bank Ltd', 'BASIC'],
  ['Islami Bank Bangladesh PLC', 'IBBL'],
  ['Dutch-Bangla Bank PLC', 'DBBL'],
  ['BRAC Bank PLC', 'BRAC'],
  ['Pubali Bank PLC', 'PUBALI'],
  ['The City Bank PLC', 'CITY'],
  ['Eastern Bank PLC', 'EBL'],
  ['Prime Bank PLC', 'PRIME'],
  ['UCB PLC', 'UCB'],
  ['Bank Asia PLC', 'ASIA'],
  ['Mutual Trust Bank PLC', 'MTB'],
  ['Trust Bank PLC', 'TRUST'],
  ['Mercantile Bank PLC', 'MBL'],
  ['Southeast Bank PLC', 'SEBL'],
  ['Jamuna Bank PLC', 'JBL'],
  ['ONE Bank PLC', 'ONE'],
  ['Dhaka Bank PLC', 'DBL'],
  ['Uttara Bank PLC', 'UTTARA'],
  ['National Bank Ltd', 'NBL'],
  ['Al-Arafah Islami Bank PLC', 'AIBL'],
  ['EXIM Bank PLC', 'EXIM'],
  ['Shahjalal Islami Bank PLC', 'SJIBL'],
  ['First Security Islami Bank', 'FSIBL'],
  ['Social Islami Bank PLC', 'SIBL'],
  ['AB Bank PLC', 'ABBL'],
  ['NCC Bank PLC', 'NCC'],
  ['Premier Bank PLC', 'PREMIER'],
  ['Standard Bank PLC', 'SBL'],
  ['IFIC Bank PLC', 'IFIC'],
  ['NRBC Bank PLC', 'NRBC'],
  ['NRB Bank PLC', 'NRB'],
  ['Midland Bank PLC', 'MDB'],
  ['Modhumoti Bank PLC', 'MODHU'],
  ['SBAC Bank PLC', 'SBAC'],
  ['Padma Bank PLC', 'PADMA'],
  ['Meghna Bank PLC', 'MEGHNA'],
  ['Shimanto Bank PLC', 'SHIMANTO'],
  ['Community Bank Bangladesh', 'CBBL'],
  ['Bengal Commercial Bank', 'BGCB'],
  ['Global Islami Bank PLC', 'GIB'],
  ['Union Bank PLC', 'UNION'],
  ['Citizens Bank PLC', 'CITIZENS'],
  ['Standard Chartered Bank', 'SCB'],
  ['HSBC Bangladesh', 'HSBC'],
];

export const ALL_BANKS: BankDirectoryItem[] = BANK_TUPLES.map(([name, shortCode]) => ({
  bnName: name,
  enName: name,
  shortCode,
  isMobileBanking: false,
  searchAliases: `${name.toLowerCase()} ${shortCode.toLowerCase()} bank`,
  category: 'BANK',
}));

export const ALL_PAYMENT_METHODS: BankDirectoryItem[] = [
  ...CASH_OPTIONS,
  ...MOBILE_BANKING_OPTIONS,
  ...ALL_BANKS,
];

export function filterPaymentMethods(query: string): BankDirectoryItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return ALL_PAYMENT_METHODS;
  return ALL_PAYMENT_METHODS.filter(
    (item) =>
      item.enName.toLowerCase().includes(q) ||
      item.bnName.toLowerCase().includes(q) ||
      item.shortCode.toLowerCase().includes(q) ||
      item.searchAliases.toLowerCase().includes(q)
  );
}

export const DEFAULT_ONLINE_PAYMENT_CONFIG: OnlinePaymentConfig = {
  isOnlinePaymentEnabled: true,
  accounts: [
    { id: 'acc_bkash', channel: 'BKASH', accountNumber: '', accountType: 'Personal', isEnabled: true },
    { id: 'acc_nagad', channel: 'NAGAD', accountNumber: '', accountType: 'Personal', isEnabled: true },
    { id: 'acc_rocket', channel: 'ROCKET', accountNumber: '', accountType: 'Personal', isEnabled: false },
    { id: 'acc_bank', channel: 'BANK', accountNumber: '', accountType: 'Bank Account', isEnabled: true },
  ],
};

export const DEFAULT_APP_STATE: DepotAppState = {
  transactions: [],
  members: [],
  memberTakaJoma: [],
  monthlySales: [],
  onlinePaymentConfig: DEFAULT_ONLINE_PAYMENT_CONFIG,
  memberAppDownloadUrl: WEBSITE_BASE_URL,
  adminAuth: {
    loginId: 'rangpur',
    passwordHash: '',
    defaultPassword: true,
  },
};

export function createSampleDepotState(selectedMonth: string, todayDate: string): DepotAppState {
  const now = Date.now();
  const sampleMembers = [
    {
      id: 'sample_mpo_1',
      name: 'Abdul Karim',
      code: '2501',
      designation: 'MPO',
      market: 'Lalmonirhat Sadar',
      area: 'Lalmonirhat',
      depot: 'RANGPUR',
      zone: 'RANGPUR',
      phone: '01711000001',
      role: 'RX_MPO',
      joiningDate: todayDate,
      active: true,
      isActive: true,
      salesAmount: 0,
      memberCategory: 'sales',
      createdAtMs: now - 50000,
    },
    {
      id: 'sample_mpo_2',
      name: 'Shafiqul Islam',
      code: '2502',
      designation: 'MPO',
      market: 'Kurigram Sadar',
      area: 'Kurigram',
      depot: 'RANGPUR',
      zone: 'RANGPUR',
      phone: '01711000002',
      role: 'RX_MPO',
      joiningDate: todayDate,
      active: true,
      isActive: true,
      salesAmount: 0,
      memberCategory: 'sales',
      createdAtMs: now - 40000,
    },
    {
      id: 'sample_am_1',
      name: 'Abdul Aziz',
      code: '2500',
      designation: 'AM',
      market: '',
      area: 'Lalmonirhat',
      depot: 'RANGPUR',
      zone: 'RANGPUR',
      phone: '01786976220',
      role: 'Area Manager',
      joiningDate: todayDate,
      active: true,
      isActive: true,
      salesAmount: 0,
      memberCategory: 'sales',
      createdAtMs: now - 30000,
    },
    {
      id: 'sample_asm_1',
      name: 'Mahmudul Hasan',
      code: '1101',
      designation: 'ASM',
      market: '',
      area: '',
      depot: 'RANGPUR',
      zone: 'RANGPUR',
      phone: '01711000004',
      role: 'Area Sales Manager',
      joiningDate: todayDate,
      active: true,
      isActive: true,
      salesAmount: 0,
      memberCategory: 'sales',
      createdAtMs: now - 20000,
    },
    {
      id: 'sample_da_1',
      name: 'Kamrul Islam',
      code: 'DA-01',
      designation: 'DA',
      market: '',
      area: 'Lalmonirhat',
      depot: 'RANGPUR',
      zone: 'RANGPUR',
      phone: '01711000005',
      role: 'Delivery Assistant',
      joiningDate: todayDate,
      active: true,
      isActive: true,
      salesAmount: 0,
      memberCategory: 'distribution',
      createdAtMs: now - 10000,
    },
  ];

  const sampleSales = [
    {
      id: `sample_sale_2501_${selectedMonth}`,
      yearMonth: selectedMonth,
      code: '2501',
      name: 'Abdul Karim',
      designation: 'MPO',
      area: 'Lalmonirhat',
      zone: 'RANGPUR',
      tpSales: 120000,
      tpPlusVat: 138000,
      createdAtMs: now,
    },
    {
      id: `sample_sale_2502_${selectedMonth}`,
      yearMonth: selectedMonth,
      code: '2502',
      name: 'Shafiqul Islam',
      designation: 'MPO',
      area: 'Kurigram',
      zone: 'RANGPUR',
      tpSales: 95000,
      tpPlusVat: 109250,
      createdAtMs: now,
    },
  ];

  const sampleDeposits = [
    {
      id: 'sample_dep_1',
      memberId: 'sample_mpo_1',
      name: 'Abdul Karim',
      code: '2501',
      depot: 'RANGPUR',
      designation: 'MPO',
      area: 'Lalmonirhat',
      bankName: 'Sonali Bank PLC',
      amount: 85000,
      date: todayDate,
      note: 'Slip #SB-102',
      submittedByRole: 'ADMIN',
      createdAtMs: now - 5000,
      approvalStatus: 'APPROVED' as const,
      reviewedAtMs: now - 5000,
    },
    {
      id: 'sample_dep_2',
      memberId: 'sample_mpo_2',
      name: 'Shafiqul Islam',
      code: '2502',
      depot: 'RANGPUR',
      designation: 'MPO',
      area: 'Kurigram',
      bankName: 'bKash',
      amount: 25000,
      date: todayDate,
      note: 'TrxID BK8821',
      submittedByRole: 'MEMBER',
      createdAtMs: now - 2000,
      approvalStatus: 'PENDING' as const,
      reviewedAtMs: 0,
    },
  ];

  const sampleTransactions = [
    {
      id: 'taka_joma_sample_dep_1',
      userId: 'local_rafiqul',
      type: 'income' as const,
      amount: 85000,
      category: 'Member Taka Joma',
      note: 'Abdul Karim • Sonali Bank PLC • Slip #SB-102',
      date: todayDate,
      account: 'bank' as const,
      createdAtMs: now - 5000,
    },
    {
      id: 'sample_tx_expense_1',
      userId: 'local_rafiqul',
      type: 'expense' as const,
      amount: 12500,
      category: 'Depot Transport',
      note: 'Delivery van fuel',
      date: todayDate,
      account: 'cash' as const,
      createdAtMs: now - 3000,
    },
  ];

  return {
    ...structuredClone(DEFAULT_APP_STATE),
    transactions: sampleTransactions,
    members: sampleMembers,
    memberTakaJoma: sampleDeposits,
    monthlySales: sampleSales,
  };
}
