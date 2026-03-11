import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, Pressable, StyleSheet, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

import { subscribeToProjects, type Project } from '@/lib/projects';
import { getAllProfiles, type UserProfile } from '@/lib/profile';

type Holiday = {
  date: string; // YYYY-MM-DD
  name: string;
  type: string;
};

// Philippines holidays for 2026 (current year)
const PH_HOLIDAYS_2026: Holiday[] = [
  // Regular holidays
  { date: '2026-01-01', name: "New Year's Day", type: 'Regular Holiday' },
  { date: '2026-04-02', name: 'Maundy Thursday', type: 'Regular Holiday' },
  { date: '2026-04-03', name: 'Good Friday', type: 'Regular Holiday' },
  { date: '2026-04-09', name: 'Araw ng Kagitingan', type: 'Regular Holiday' },
  { date: '2026-05-01', name: 'Labor Day', type: 'Regular Holiday' },
  { date: '2026-06-12', name: 'Independence Day', type: 'Regular Holiday' },
  { date: '2026-08-31', name: 'National Heroes Day', type: 'Regular Holiday' },
  { date: '2026-11-30', name: 'Bonifacio Day', type: 'Regular Holiday' },
  { date: '2026-12-25', name: 'Christmas Day', type: 'Regular Holiday' },
  { date: '2026-12-30', name: 'Rizal Day', type: 'Regular Holiday' },

  // Special non-working days
  { date: '2026-08-21', name: 'Ninoy Aquino Day', type: 'Special Non-Working Day' },
  { date: '2026-11-01', name: "All Saints' Day", type: 'Special Non-Working Day' },
  { date: '2026-12-08', name: 'Feast of the Immaculate Conception of Mary', type: 'Special Non-Working Day' },
  { date: '2026-12-31', name: 'Last Day of the Year', type: 'Special Non-Working Day' },

  // Additional special non-working days
  { date: '2026-02-17', name: 'Chinese New Year', type: 'Additional Special Non-Working Day' },
  { date: '2026-04-04', name: 'Black Saturday', type: 'Additional Special Non-Working Day' },
  { date: '2026-11-02', name: "All Souls' Day", type: 'Additional Special Non-Working Day' },
  { date: '2026-12-24', name: 'Christmas Eve', type: 'Additional Special Non-Working Day' },

  // Special working day
  { date: '2026-02-25', name: 'EDSA People Power Revolution Anniversary', type: 'Special Working Day' },
];

function getCurrentYearHolidays(year: number): Holiday[] {
  if (year === 2026) return PH_HOLIDAYS_2026;
  return [];
}

function getDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseEventDateString(eventDate: string): Date | null {
  if (!eventDate) return null;
  const direct = new Date(eventDate);
  if (!Number.isNaN(direct.getTime())) return direct;
  // Fallback for "Month Day, Year" strings
  const match = eventDate.match(/^([A-Za-z]+)\s+(\d{1,2}),\s*(\d{4})$/);
  if (!match) return null;
  const [, monthName, dayStr, yearStr] = match;
  const monthIndex = [
    'january',
    'february',
    'march',
    'april',
    'may',
    'june',
    'july',
    'august',
    'september',
    'october',
    'november',
    'december',
  ].indexOf(monthName.toLowerCase());
  if (monthIndex === -1) return null;
  const y = Number(yearStr);
  const d = Number(dayStr);
  if (!y || !d) return null;
  const parsed = new Date(y, monthIndex, d);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function getProjectDateKey(project: Project): string | null {
  if (project.eventDateKey && project.eventDateKey.length === 10) {
    return project.eventDateKey;
  }
  const parsed = parseEventDateString(project.eventDate);
  return parsed ? getDateKey(parsed) : null;
}

function formatMonthYear(date: Date): string {
  return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

function formatReadableDateKey(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  if (!y || !m || !d) return key;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export default function CalendarScreen() {
  const router = useRouter();
  const [projects, setProjects] = useState<Project[]>([]);
  const [profiles, setProfiles] = useState<UserProfile[]>([]);
  const [currentMonth, setCurrentMonth] = useState(() => new Date());
  const [selectedDateKey, setSelectedDateKey] = useState(() => getDateKey(new Date()));

  useEffect(() => {
    const unsub = subscribeToProjects(setProjects);
    return () => unsub?.();
  }, []);

  useEffect(() => {
    void getAllProfiles()
      .then(setProfiles)
      .catch(() => {
        // ignore for now; calendar will just not show birthdays
      });
  }, []);

  const year = currentMonth.getFullYear();
  const holidays = useMemo(() => getCurrentYearHolidays(year), [year]);

  const holidaysByDate = useMemo(() => {
    const map: Record<string, Holiday[]> = {};
    for (const h of holidays) {
      if (!map[h.date]) map[h.date] = [];
      map[h.date].push(h);
    }
    return map;
  }, [holidays]);

  const birthdaysByDate = useMemo(() => {
    const map: Record<string, UserProfile[]> = {};
    for (const profile of profiles) {
      let birthdaySource: Date | null = null;
      if (profile.dateOfBirthKey && profile.dateOfBirthKey.length === 10) {
        const [y, m, d] = profile.dateOfBirthKey.split('-').map(Number);
        if (m && d) {
          birthdaySource = new Date(y || 2000, m - 1, d);
        }
      } else if (profile.dateOfBirth) {
        birthdaySource = parseEventDateString(profile.dateOfBirth);
      }
      if (!birthdaySource) continue;
      const month = birthdaySource.getMonth();
      const day = birthdaySource.getDate();
      // Map birthday to this calendar year
      let thisYearDate = new Date(year, month, day);
      // Handle Feb 29 on non-leap years by falling back to Feb 28
      if (thisYearDate.getMonth() !== month) {
        thisYearDate = new Date(year, month, Math.max(1, day - 1));
      }
      const key = getDateKey(thisYearDate);
      if (!map[key]) map[key] = [];
      map[key].push(profile);
    }
    return map;
  }, [profiles, year]);

  const projectsByDate = useMemo(() => {
    const map: Record<string, Project[]> = {};
    for (const project of projects) {
      const key = getProjectDateKey(project);
      if (!key) continue;
      if (!map[key]) map[key] = [];
      map[key].push(project);
    }
    return map;
  }, [projects]);

  const handlePrevMonth = () => {
    setCurrentMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  // Build grid for current month
  const firstOfMonth = new Date(year, currentMonth.getMonth(), 1);
  const firstWeekday = firstOfMonth.getDay(); // 0=Sun
  const daysInMonth = new Date(year, currentMonth.getMonth() + 1, 0).getDate();

  const cells: (Date | null)[] = [];
  for (let i = 0; i < firstWeekday; i++) cells.push(null);
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push(new Date(year, currentMonth.getMonth(), day));
  }
  while (cells.length % 7 !== 0) cells.push(null);

  const todayKey = getDateKey(new Date());

  const selectedProjects = projectsByDate[selectedDateKey] ?? [];
  const selectedHolidays = holidaysByDate[selectedDateKey] ?? [];
  const selectedBirthdays = birthdaysByDate[selectedDateKey] ?? [];

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar style="dark" backgroundColor="#ffffff" />

      {/* Top bar */}
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={10} style={styles.backBtn}>
          <MaterialIcons name="arrow-back-ios" size={22} color="#0f172a" />
        </Pressable>
        <Text style={styles.topBarTitle} numberOfLines={1}>
          Calendar of Activities
        </Text>
        <View style={{ width: 36 }} />
      </View>

      <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        {/* Month selector */}
        <View style={styles.monthHeader}>
          <Pressable
            onPress={handlePrevMonth}
            hitSlop={8}
            style={({ pressed }) => [styles.monthNavBtn, pressed && { opacity: 0.6 }]}
          >
            <MaterialIcons name="chevron-left" size={24} color="#0f172a" />
          </Pressable>
          <Text style={styles.monthTitle}>{formatMonthYear(currentMonth)}</Text>
          <Pressable
            onPress={handleNextMonth}
            hitSlop={8}
            style={({ pressed }) => [styles.monthNavBtn, pressed && { opacity: 0.6 }]}
          >
            <MaterialIcons name="chevron-right" size={24} color="#0f172a" />
          </Pressable>
        </View>

        {/* Weekday labels */}
        <View style={styles.weekdaysRow}>
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <Text key={d} style={styles.weekdayText}>
              {d}
            </Text>
          ))}
        </View>

        {/* Calendar grid */}
        <View style={styles.grid}>
          {cells.map((date, idx) => {
            if (!date) {
              return <View key={idx} style={styles.cell} />;
            }
            const key = getDateKey(date);
            const day = date.getDate();
            const dayProjects = projectsByDate[key] ?? [];
            const dayHolidays = holidaysByDate[key] ?? [];
            const dayBirthdays = birthdaysByDate[key] ?? [];
            const isToday = key === todayKey;
            const isSelected = key === selectedDateKey;

            return (
              <Pressable
                key={key}
                style={[
                  styles.cell,
                  isSelected && styles.cellSelected,
                  isToday && !isSelected && styles.cellTodayOutline,
                ]}
                onPress={() => setSelectedDateKey(key)}
              >
                <View style={styles.cellDayRow}>
                  <Text
                    style={[
                      styles.dayText,
                      isSelected && styles.dayTextSelected,
                      !isSelected && isToday && styles.dayTextToday,
                    ]}
                  >
                    {day}
                  </Text>
                  {dayHolidays.length > 0 && <View style={styles.holidayDot} />}
                </View>

                {/* Show up to 2 project titles */}
                {dayProjects.slice(0, 2).map((p) => (
                  <View key={p.id} style={styles.eventPill}>
                    <Text style={styles.eventPillText} numberOfLines={1}>
                      {p.title}
                    </Text>
                  </View>
                ))}
                {dayProjects.length > 2 && (
                  <Text style={styles.moreText}>+{dayProjects.length - 2} more</Text>
                )}

                {/* Simple holiday label */}
                {dayHolidays.length > 0 && (
                  <Text style={styles.holidayLabel} numberOfLines={1}>
                    {dayHolidays[0].name}
                  </Text>
                )}

                {/* Birthdays indicator */}
                {dayBirthdays.length > 0 && (
                  <View style={styles.birthdayRow}>
                    <MaterialIcons name="cake" size={11} color="#f97316" />
                    <Text style={styles.birthdayText} numberOfLines={1}>
                      {dayBirthdays.length === 1
                        ? dayBirthdays[0].displayName || 'Birthday'
                        : `${dayBirthdays.length} birthdays`}
                    </Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>

        {/* Selected day details */}
        <View style={styles.detailsSection}>
          <Text style={styles.detailsTitle}>{formatReadableDateKey(selectedDateKey)}</Text>

          {selectedHolidays.length > 0 && (
            <View style={styles.detailsBlock}>
              <Text style={styles.detailsSubtitle}>Philippines Holidays</Text>
              {selectedHolidays.map((h) => (
                <View key={h.name} style={styles.detailRow}>
                  <MaterialIcons name="flag" size={18} color="#0ea5e9" />
                  <View style={{ marginLeft: 8 }}>
                    <Text style={styles.detailText}>{h.name}</Text>
                    <Text style={styles.detailMeta}>{h.type}</Text>
                  </View>
                </View>
              ))}
            </View>
          )}

          {selectedBirthdays.length > 0 && (
            <View style={styles.detailsBlock}>
              <Text style={styles.detailsSubtitle}>Birthdays</Text>
              {selectedBirthdays.map((b) => (
                <View key={b.uid} style={styles.detailRow}>
                  <MaterialIcons name="cake" size={18} color="#f97316" />
                  <View style={{ marginLeft: 8 }}>
                    <Text style={styles.detailText}>{b.displayName}</Text>
                    <Text style={styles.detailMeta}>
                      {b.designation || 'Member'}
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}

          <View style={styles.detailsBlock}>
            <Text style={styles.detailsSubtitle}>Projects</Text>
            {selectedProjects.length === 0 ? (
              <Text style={styles.emptyText}>No projects scheduled on this date.</Text>
            ) : (
              selectedProjects.map((p) => (
                <Pressable
                  key={p.id}
                  onPress={() => router.push(`/project/${p.id}`)}
                  style={({ pressed }) => [styles.projectRow, pressed && { opacity: 0.7 }]}
                >
                  <View style={styles.projectBullet} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.projectTitle} numberOfLines={1}>
                      {p.title}
                    </Text>
                    {p.location ? (
                      <Text style={styles.projectMeta} numberOfLines={1}>
                        {p.location}
                      </Text>
                    ) : null}
                  </View>
                  <MaterialIcons name="chevron-right" size={20} color="#cbd5e1" />
                </Pressable>
              ))
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#fff' },

  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#fff',
  },
  backBtn: { padding: 4 },
  topBarTitle: {
    flex: 1,
    textAlign: 'center',
    fontWeight: '700',
    fontSize: 16,
    color: '#0f172a',
  },

  body: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 24,
  },

  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  monthTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
  },
  monthNavBtn: {
    padding: 4,
  },

  weekdaysRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
    paddingHorizontal: 4,
  },
  weekdayText: {
    width: 32,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '600',
    color: '#94a3b8',
  },

  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#fff',
  },
  cell: {
    width: `${100 / 7}%`,
    minHeight: 72,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#e2e8f0',
    padding: 4,
  },
  cellSelected: {
    backgroundColor: '#fdf2f8',
  },
  cellTodayOutline: {
    borderWidth: 1.5,
    borderColor: '#be185d',
  },
  cellDayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  dayText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0f172a',
  },
  dayTextSelected: {
    color: '#be185d',
  },
  dayTextToday: {
    color: '#be185d',
  },

  holidayDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#0ea5e9',
  },

  eventPill: {
    marginTop: 2,
    borderRadius: 999,
    paddingHorizontal: 6,
    paddingVertical: 2,
    backgroundColor: '#fecdd3',
  },
  eventPillText: {
    fontSize: 10,
    fontWeight: '600',
    color: '#9f1239',
  },
  moreText: {
    marginTop: 1,
    fontSize: 10,
    color: '#64748b',
  },
  holidayLabel: {
    marginTop: 2,
    fontSize: 9,
    color: '#0369a1',
    fontWeight: '600',
  },

  birthdayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
    gap: 3,
  },
  birthdayText: {
    fontSize: 10,
    color: '#9a3412',
    fontWeight: '500',
    flexShrink: 1,
  },

  detailsSection: {
    marginTop: 16,
    gap: 12,
  },
  detailsTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 4,
  },
  detailsBlock: {
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 12,
    backgroundColor: '#f8fafc',
  },
  detailsSubtitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0f172a',
    marginBottom: 8,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  detailText: {
    fontSize: 13,
    color: '#0f172a',
    fontWeight: '600',
  },
  detailMeta: {
    fontSize: 12,
    color: '#64748b',
  },

  emptyText: {
    fontSize: 13,
    color: '#94a3b8',
  },

  projectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
  },
  projectBullet: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#be185d',
    marginRight: 8,
  },
  projectTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0f172a',
  },
  projectMeta: {
    fontSize: 12,
    color: '#64748b',
  },
});

