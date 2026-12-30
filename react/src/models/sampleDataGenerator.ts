import { md5 } from 'js-md5';
import { sha256 } from 'js-sha256';
import { determineMimeType, getMediaCategory } from '../services/filePreviewService';
import { formatDateTime, formatFileSize, formatRecordSize } from '../utils/format';
import { RECOVERY_STATUSES, type EvidenceRecord, type FileArtifact } from './types';

/**
 * Generates synthetic forensic evidence records for the POC demo.
 * Deterministic seed ensures repeatable demos.
 */

/**
 * Port of .NET's seeded `System.Random` (the Knuth subtractive generator used for `new Random(seed)`).
 * The WPF original seeds it with 42 / 43 / 7, so using the identical algorithm reproduces its exact
 * sample data: the same records, timestamps, heatmap cells and chart values as the WPF app.
 */
class SeededRandom {
  private static readonly MBIG = 2147483647;
  private static readonly MSEED = 161803398;
  private readonly seedArray = new Array<number>(56).fill(0);
  private inext = 0;
  private inextp = 21;

  constructor(seed: number) {
    const MBIG = SeededRandom.MBIG;
    const sa = this.seedArray;
    const subtraction = seed === -2147483648 ? MBIG : Math.abs(seed);
    let mj = SeededRandom.MSEED - subtraction;
    sa[55] = mj;
    let mk = 1;
    for (let i = 1; i < 55; i++) {
      const ii = (21 * i) % 55;
      sa[ii] = mk;
      mk = mj - mk;
      if (mk < 0) mk += MBIG;
      mj = sa[ii];
    }
    for (let k = 1; k < 5; k++)
      for (let i = 1; i < 56; i++) {
        sa[i] -= sa[1 + ((i + 30) % 55)];
        if (sa[i] < 0) sa[i] += MBIG;
      }
  }

  private internalSample(): number {
    let locINext = this.inext + 1;
    if (locINext >= 56) locINext = 1;
    let locINextp = this.inextp + 1;
    if (locINextp >= 56) locINextp = 1;
    let ret = this.seedArray[locINext] - this.seedArray[locINextp];
    if (ret === SeededRandom.MBIG) ret--;
    if (ret < 0) ret += SeededRandom.MBIG;
    this.seedArray[locINext] = ret;
    this.inext = locINext;
    this.inextp = locINextp;
    return ret;
  }

  /** Random.NextDouble(): [0, 1) */
  nextDouble(): number {
    return this.internalSample() * (1.0 / SeededRandom.MBIG);
  }

  /** Random.Next(max) -> [0, max) or Random.Next(min, max) -> [min, max) (ranges below 2^31). */
  next(minOrMax: number, max?: number): number {
    const [lo, hi] = max === undefined ? [0, minOrMax] : [minOrMax, max];
    return lo + Math.trunc(this.nextDouble() * (hi - lo));
  }
}

const CONTACTS = [
  'Alex Mercer', 'Riya Sharma', 'John Doe', 'Maria Lopez', 'David Kim',
  'Sarah Chen', 'Ravi Patel', 'Emma Wilson', 'Omar Hassan', 'Ling Wei',
  'Nina Petrov', 'Carlos Mendez', 'Fatima Ali', 'Tom Becker', 'Ana Silva',
];
const PHONES = CONTACTS.map((_, i) => `+1-555-01${String(i + 1).padStart(2, '0')}`);
const DEVICES = ['iPhone 14 (Suspect A)', 'Samsung S23 (Suspect B)', 'Dell Laptop XP-77', 'USB Drive KING-16GB'];
const URLS = [
  'https://mail.google.com/u/0/inbox', 'https://bank.example.com/login',
  'https://shopping.example.org/checkout', 'https://news.example.net/article/42',
  'https://social.example.app/profile/123', 'https://search.example.com?q=test',
];
const FILE_PATH_LIST = [
  '/data/media/IMG_2043.jpg', '/data/media/VID_0092.mp4', '/docs/report_final.docx',
  '/downloads/archive.zip', '/data/media/IMG_0917.png', '/docs/financials_2024.xlsx',
];
const MESSAGE_BODIES = [
  'Meet me at the usual place @ 9', 'Did you get the files?', 'Call me when free',
  'Transfer done, check balance', 'We need to talk about the delivery',
  'Here are the documents you asked', 'Everything is set for tomorrow',
  "Don't forget our agreement", 'Call forward confirmation received', 'See you tomorrow',
];
const ACCOUNT_NAMES = [
  'john.doe@gmail.com', 'j.doe_work@outlook.com', 'user_92@protonmail.com',
  'account_1@yahoo.com', 'primary@icloud.com',
];

export const CASE_ID = 'CASE-2026-001';

/**
 * An id in UUID form derived from the item's position, so an item keeps its id, and the hashes that include it, on
 * every load. It takes nothing from the seeded generators: that would shift every value drawn after it.
 */
function stableId(kind: 'record' | 'file', index: number): string {
  const h = md5(`${CASE_ID}|${kind}|${index}`);
  // Version 8 (custom) and variant bits, as RFC 9562 asks of an id built this way.
  const variant = ((parseInt(h[16], 16) & 0x3) | 0x8).toString(16);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-8${h.slice(13, 16)}-${variant}${h.slice(17, 20)}-${h.slice(20)}`;
}

const START = new Date(2026, 4, 1, 0, 0, 0);
const END = new Date(2026, 9, 10, 23, 59, 59);

export function generateRecords(totalRecords: number): EvidenceRecord[] {
  const records: EvidenceRecord[] = [];
  const random = new SeededRandom(42);
  const sampler = new ActivitySampler(START, END);

  for (let i = 0; i < totalRecords; i++) {
    const roll = random.next(100);
    const contactIdx = random.next(CONTACTS.length);
    const rec: EvidenceRecord = {
      RecordId: stableId('record', i),
      CaseId: CASE_ID,
      DeviceName: DEVICES[random.next(DEVICES.length)],
      Timestamp: sampler.next(random),
      SourceInfo: `/evidence/orig/artifact_${String(i % 99).padStart(2, '0')}.db`,
      Counterparty: `${CONTACTS[contactIdx]} (${PHONES[contactIdx]})`,
      Application: '',
      EvidenceType: 'Call',
      Direction: 'None',
      Content: '',
      SizeBytes: 0,
      RecoveryStatus: 'Recovered',
      HashMD5: '',
      HashSHA256: '',
      SizeDisplay: '',
    };

    if (roll < 35) {
      rec.EvidenceType = 'Call';
      rec.Application = 'Call Log';
      rec.Direction = random.next(2) === 0 ? 'Incoming' : 'Outgoing';
      rec.Content = `Call duration: ${random.next(5, 2400)} sec`;
    } else if (roll < 70) {
      rec.EvidenceType = 'Message';
      const msgApps = ['WhatsApp', 'SMS', 'Telegram'];
      rec.Application = msgApps[random.next(msgApps.length)];
      rec.Direction = random.next(2) === 0 ? 'Incoming' : 'Outgoing';
      rec.Content = MESSAGE_BODIES[random.next(MESSAGE_BODIES.length)];
    } else if (roll < 82) {
      rec.EvidenceType = 'BrowserHistory';
      const browsers = ['Chrome', 'Edge'];
      rec.Application = browsers[random.next(browsers.length)];
      rec.Counterparty = 'Web';
      rec.Content = URLS[random.next(URLS.length)];
    } else if (roll < 94) {
      rec.EvidenceType = 'File';
      rec.Application = 'Files';
      rec.Counterparty = 'Device';
      rec.Content = FILE_PATH_LIST[random.next(FILE_PATH_LIST.length)];
      rec.SizeBytes = random.next(5_000, 250_000_000);
    } else if (roll < 98) {
      rec.EvidenceType = 'Account';
      rec.Application = 'Gmail';
      rec.Counterparty = 'Account';
      rec.Content = ACCOUNT_NAMES[random.next(ACCOUNT_NAMES.length)];
    } else {
      rec.EvidenceType = 'Contact';
      rec.Application = 'Contacts';
      rec.Content = `Contact record for ${CONTACTS[contactIdx]}`;
    }

    rec.RecoveryStatus = RECOVERY_STATUSES[random.next(3)];
    rec.SizeDisplay = formatRecordSize(rec.SizeBytes);
    // The wall-clock text, not toISOString(): that would give each viewer's time zone its own hashes.
    const raw = `${rec.RecordId}|${rec.CaseId}|${rec.DeviceName}|${rec.Application}|${rec.EvidenceType}|${rec.Content}|${formatDateTime(rec.Timestamp)}`;
    rec.HashMD5 = md5(raw);
    rec.HashSHA256 = sha256(raw);
    records.push(rec);
  }
  return records;
}

// ---------------- File artifacts (File & Media Analysis tab) ----------------

const FILE_PROFILES: [string, number, number][] = [
  ['.pdf', 500_000, 50_000_000],
  ['.jpg', 100_000, 10_000_000],
  ['.png', 100_000, 8_000_000],
  ['.mp4', 10_000_000, 500_000_000],
  ['.docx', 500_000, 20_000_000],
  ['.xlsx', 300_000, 15_000_000],
  ['.zip', 1_000_000, 100_000_000],
  ['.txt', 10_000, 2_000_000],
  ['.html', 20_000, 3_000_000],
  ['.mp3', 2_000_000, 15_000_000],
  ['.gif', 200_000, 6_000_000],
  ['.avi', 20_000_000, 400_000_000],
  ['.csv', 50_000, 5_000_000],
  ['.pptx', 1_000_000, 40_000_000],
];

const FILE_FOLDERS = [
  '/data/media/', '/data/media/DCIM/', '/documents/', '/downloads/',
  '/attachments/mail/', '/system/tmp/', '/backup/', '/whatsapp/media/',
];

/** Synthetic recovered file artifacts (deterministic, seed 43) with realistic size distributions per type. */
export function generateFileArtifacts(count: number, caseId = CASE_ID): FileArtifact[] {
  const files: FileArtifact[] = [];
  const random = new SeededRandom(43);
  const apps = ['Photos', 'Browser', 'Mail', 'Documents', 'Media Player', 'System', 'WhatsApp'];
  const nameStems = 'IMG DOC VID REP FIN ARC NOTE DATA SCAN AUDIO CAP LOG EXM PKG'.split(' ');
  // Same as C# (int)(end - start).TotalSeconds on UTC values; computed in UTC so local DST can't shift it.
  const spanSeconds = Math.floor((Date.UTC(2026, 9, 10, 23, 59, 59) - Date.UTC(2026, 4, 1)) / 1000);

  for (let i = 0; i < count; i++) {
    const [ext, min, max] = FILE_PROFILES[random.next(FILE_PROFILES.length)];
    const name = `${nameStems[random.next(nameStems.length)]}_${String(2043 + i).padStart(4, '0')}${ext}`;
    const path = FILE_FOLDERS[random.next(FILE_FOLDERS.length)] + name;
    const created = new Date(2026, 4, 1, 0, 0, random.next(spanSeconds)); // wall-clock add, like C# UTC AddSeconds
    const size = min + Math.floor(random.nextDouble() * (max - min));
    const category = getMediaCategory(name);

    const file: FileArtifact = {
      FileId: stableId('file', i),
      CaseId: caseId,
      FileName: name,
      FileExtension: ext,
      FileType: determineMimeType(name),
      FilePath: path,
      FileSizeBytes: size,
      CreatedDate: created,
      ModifiedDate: new Date(created.getTime() + random.next(0, 10000) * 60000),
      RecoveryStatus: RECOVERY_STATUSES[random.next(3)],
      DeviceName: DEVICES[random.next(DEVICES.length)],
      Application: apps[random.next(apps.length)],
      HashMD5: '',
      HashSHA256: '',
      Category: category,
      CategoryDisplay: category,
      SizeDisplay: formatFileSize(size),
    };
    const raw = `${file.FileId}|${file.CaseId}|${file.FileName}|${file.FileSizeBytes}|${formatDateTime(file.CreatedDate)}`;
    file.HashMD5 = md5(raw);
    file.HashSHA256 = sha256(raw);
    files.push(file);
  }
  return files;
}

/**
 * Shapes timestamps so the Activity Heatmap shows every band (below 10 ... 400 per cell):
 * days are assigned to activity tiers and hours follow a business-hours or peak profile.
 */
class ActivitySampler {
  // (days, records per day, usePeakProfile) — tuned so every (day,hour) cell lands inside a legend band.
  private static readonly TIERS: [number, number, boolean][] = [
    [5, 2500, true], // Heavy    peak hours ~500 / cell
    [5, 1250, true], // Busy     peak hours ~250 / cell
    [8, 1800, false], // Moderate ~140 / cell
    [8, 800, false], // Light    ~65  / cell
    [20, 300, false], // Low      ~25  / cell
  ];
  private static readonly QUIET_PER_DAY = 40; // remaining days: below 10 / cell
  private static readonly NORMAL_PROFILE = ActivitySampler.buildProfile(false);
  private static readonly PEAK_PROFILE = ActivitySampler.buildProfile(true);

  private readonly start: Date;
  private readonly dayCum: number[];
  private readonly dayPeak: boolean[];

  constructor(start: Date, end: Date) {
    this.start = new Date(start.getFullYear(), start.getMonth(), start.getDate());
    const endDay = new Date(end.getFullYear(), end.getMonth(), end.getDate());
    const days = Math.round((endDay.getTime() - this.start.getTime()) / 86_400_000) + 1;
    const perDay = new Array<number>(days).fill(ActivitySampler.QUIET_PER_DAY);
    this.dayPeak = new Array<boolean>(days).fill(false);

    const order = Array.from({ length: days }, (_, i) => i);
    const rnd = new SeededRandom(7);
    for (let i = order.length - 1; i > 0; i--) {
      const j = rnd.next(i + 1);
      [order[i], order[j]] = [order[j], order[i]];
    }

    let k = 0;
    for (const [tierDays, tierPerDay, peak] of ActivitySampler.TIERS)
      for (let n = 0; n < tierDays && k < order.length; n++, k++) {
        perDay[order[k]] = tierPerDay;
        this.dayPeak[order[k]] = peak;
      }

    let sum = 0;
    this.dayCum = perDay.map((v) => (sum += v));
  }

  next(random: SeededRandom): Date {
    const r = random.nextDouble() * this.dayCum[this.dayCum.length - 1];
    let lo = 0;
    let hi = this.dayCum.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (this.dayCum[mid] < r) lo = mid + 1;
      else hi = mid;
    }
    const day = lo;

    const profile = this.dayPeak[day] ? ActivitySampler.PEAK_PROFILE : ActivitySampler.NORMAL_PROFILE;
    const h = random.nextDouble();
    let hour = 0;
    while (hour < 23 && h > profile[hour]) hour++;

    return new Date(
      this.start.getFullYear(), this.start.getMonth(), this.start.getDate() + day,
      hour, 0, random.next(3600),
    );
  }

  private static buildProfile(peak: boolean): number[] {
    const w = Array.from({ length: 24 }, (_, h) =>
      peak ? (h >= 10 && h <= 13 ? 20 : 1) : h < 7 ? 1 : h < 9 ? 4 : h < 18 ? 12 : h < 22 ? 6 : 2,
    );
    const total = w.reduce((a, b) => a + b, 0);
    let acc = 0;
    return w.map((x) => (acc += x / total));
  }
}
