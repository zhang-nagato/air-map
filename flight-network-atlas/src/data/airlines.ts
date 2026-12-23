export interface AirlineInfo {
  icao: string;
  iata: string;
  nameZh: string;
  nameEn: string;
  country: string;
  alliance: string;
  color: string;
  logo: string;
}

export const AIRLINES: Record<string, AirlineInfo> = {
  CES: {
    icao: 'CES',
    iata: 'MU',
    nameZh: '中国东方航空',
    nameEn: 'China Eastern Airlines',
    country: '中国',
    alliance: '天合联盟 SkyTeam',
    color: '#D91E2A',
    logo: '/logos/CES.png',
  },
  CPA: {
    icao: 'CPA',
    iata: 'CX',
    nameZh: '国泰航空',
    nameEn: 'Cathay Pacific',
    country: '中国香港',
    alliance: '寰宇一家 oneworld',
    color: '#006564',
    logo: '/logos/CPA.png',
  },
  DLH: {
    icao: 'DLH',
    iata: 'LH',
    nameZh: '德国汉莎航空',
    nameEn: 'Lufthansa',
    country: '德国',
    alliance: '星空联盟 Star Alliance',
    color: '#05164D',
    logo: '/logos/DLH.png',
  },
  CSC: {
    icao: 'CSC',
    iata: '3U',
    nameZh: '四川航空',
    nameEn: 'Sichuan Airlines',
    country: '中国',
    alliance: '独立运营',
    color: '#C8102E',
    logo: '/logos/CSC.png',
  },
  KLM: {
    icao: 'KLM',
    iata: 'KL',
    nameZh: '荷兰皇家航空',
    nameEn: 'KLM Royal Dutch Airlines',
    country: '荷兰',
    alliance: '天合联盟 SkyTeam',
    color: '#00A1DE',
    logo: '/logos/KLM.png',
  },
  CSN: {
    icao: 'CSN',
    iata: 'CZ',
    nameZh: '中国南方航空',
    nameEn: 'China Southern Airlines',
    country: '中国',
    alliance: '独立运营',
    color: '#008ACB',
    logo: '/logos/CSN.png',
  },
  CDG: {
    icao: 'CDG',
    iata: 'SC',
    nameZh: '山东航空',
    nameEn: 'Shandong Airlines',
    country: '中国',
    alliance: '国航系 / 凤凰知音',
    color: '#0B4DA2',
    logo: '/logos/CDG.png',
  },
  FIN: {
    icao: 'FIN',
    iata: 'AY',
    nameZh: '芬兰航空',
    nameEn: 'Finnair',
    country: '芬兰',
    alliance: '寰宇一家 oneworld',
    color: '#0B1560',
    logo: '/logos/FIN.png',
  },
  RYR: {
    icao: 'RYR',
    iata: 'FR',
    nameZh: '瑞安航空',
    nameEn: 'Ryanair',
    country: '爱尔兰',
    alliance: '低成本航空',
    color: '#073590',
    logo: '/logos/RYR.png',
  },
  RUK: {
    icao: 'RUK',
    iata: 'RK',
    nameZh: '瑞安航空英国',
    nameEn: 'Ryanair UK',
    country: '英国',
    alliance: '低成本航空',
    color: '#1E40AF',
    logo: '/logos/RUK.png',
  },
  GCR: {
    icao: 'GCR',
    iata: 'GS',
    nameZh: '天津航空',
    nameEn: 'Tianjin Airlines',
    country: '中国',
    alliance: '海航航空集团',
    color: '#B91C1C',
    logo: '/logos/GCR.png',
  },
  BAW: {
    icao: 'BAW',
    iata: 'BA',
    nameZh: '英国航空',
    nameEn: 'British Airways',
    country: '英国',
    alliance: '寰宇一家 oneworld',
    color: '#075AAA',
    logo: '/logos/BAW.png',
  },
  EZY: {
    icao: 'EZY',
    iata: 'U2',
    nameZh: '易捷航空',
    nameEn: 'easyJet',
    country: '英国',
    alliance: '低成本航空',
    color: '#FF6600',
    logo: '/logos/EZY.png',
  },
  KAL: {
    icao: 'KAL',
    iata: 'KE',
    nameZh: '大韩航空',
    nameEn: 'Korean Air',
    country: '韩国',
    alliance: '天合联盟 SkyTeam',
    color: '#00256C',
    logo: '/logos/KAL.png',
  },
  CQH: {
    icao: 'CQH',
    iata: '9C',
    nameZh: '春秋航空',
    nameEn: 'Spring Airlines',
    country: '中国',
    alliance: '低成本航空',
    color: '#008B47',
    logo: '/logos/CQH.png',
  },
  TVF: {
    icao: 'TVF',
    iata: 'TO',
    nameZh: '泛航法国航空',
    nameEn: 'Transavia France',
    country: '法国',
    alliance: '法航荷航集团',
    color: '#00D66C',
    logo: '/logos/TVF.png',
  },
};

export function getAirline(icao: string): AirlineInfo {
  const key = icao.trim().toUpperCase();
  return (
    AIRLINES[key] ?? {
      icao: key,
      iata: key.slice(0, 2),
      nameZh: key,
      nameEn: key,
      country: '',
      alliance: '',
      color: '#2563EB',
      logo: '',
    }
  );
}
