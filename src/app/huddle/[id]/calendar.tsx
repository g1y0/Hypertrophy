
import {
  useFocusEffect,
  useLocalSearchParams,
  useRouter,
} from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { supabase } from '../../../../lib/supabase';
import { useAuth } from '../../../context/AuthContext';
import type { DayStatus, WorkoutRecord } from '../../../context/WorkoutContext';

const RED = '#EF4444';
const GOLD = '#C08A35';
const REST = '#687477';
const MUTED = '#929B9C';

type Member = {
  user_id: string;
  display_name: string;
  role: string;
  account_created_at: string | null;
};

type CalendarStatus = {
  user_id: string;
  calendar_date: string;
  status: DayStatus;
};

type SharedWorkout = {
  id: string;
  user_id: string;
  workout_data: WorkoutRecord;
};

type MemberDay = {
  member: Member;
  status: DayStatus | null;
  workouts: string[];
  automaticallySkipped: boolean;
};

type StatusSummary = {
  workout: number;
  rest: number;
  skip: number;
  total: number;
};

const STATUS_ORDER: DayStatus[] = ['workout', 'rest', 'skip'];

const formatDateKey = (date: Date) =>
  [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');

const getAccountCreationDateKey = (timestamp: string | null) => {
  if (!timestamp) return null;

  const parsed = new Date(timestamp);

  if (Number.isNaN(parsed.getTime())) return null;

  return formatDateKey(parsed);
};

const getWorkoutDateKey = (date: string | Date | undefined) => {
  if (!date) return '';

  if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(date)) {
    return date.slice(0, 10);
  }

  const parsed = new Date(date);

  if (Number.isNaN(parsed.getTime())) return '';

  return formatDateKey(parsed);
};

const parseDateKey = (key: string) => {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
};

const getStatusLabel = (status: DayStatus | null) => {
  if (status === 'workout') return 'WORKOUT';
  if (status === 'rest') return 'REST DAY';
  if (status === 'skip') return 'SKIP DAY';
  return 'NO STATUS';
};

const getStatusColor = (status: DayStatus | null) => {
  if (status === 'workout') return RED;
  if (status === 'rest') return REST;
  if (status === 'skip') return GOLD;
  return '#596364';
};

const getStatusDescription = (status: DayStatus | null) => {
  if (status === 'workout') return 'Completed a workout';
  if (status === 'rest') return 'Taking a rest day';
  if (status === 'skip') return 'Marked as a skip day';
  return 'No status recorded';
};

export default function HuddleCalendarScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user, loading: authLoading } = useAuth();

  const [huddleName, setHuddleName] = useState('Huddle');
  const [members, setMembers] = useState<Member[]>([]);
  const [statuses, setStatuses] = useState<CalendarStatus[]>([]);
  const [workouts, setWorkouts] = useState<SharedWorkout[]>([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedMemberId, setSelectedMemberId] = useState('all');
  const [selectedDate, setSelectedDate] = useState(formatDateKey(new Date()));

  const todayKey = formatDateKey(new Date());

  const [displayMonth, setDisplayMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  const fetchCalendar = useCallback(async () => {
    if (!user || !id) return;

    setRefreshing(true);

    try {
      const { data: huddleData, error: huddleError } = await supabase
        .from('huddles')
        .select('name')
        .eq('id', id)
        .single();

      if (huddleError) throw huddleError;

      setHuddleName(huddleData.name);

      const { data: memberData, error: memberError } = await supabase
        .from('huddle_members')
        .select('user_id, role')
        .eq('huddle_id', id)
        .order('joined_at', { ascending: true });

      if (memberError) throw memberError;

      const memberRows = memberData ?? [];
      const userIds = memberRows.map(member => member.user_id);

      type ProfileInfo = {
        display_name: string;
        account_created_at: string | null;
      };

      let profileMap = new Map<string, ProfileInfo>();

      if (userIds.length > 0) {
        const { data: profileData, error: profileError } = await supabase
          .from('profiles')
          .select('id, display_name, account_created_at')
          .in('id', userIds);

        if (profileError) throw profileError;

        profileMap = new Map(
          (profileData ?? []).map(profile => [
            profile.id,
            {
              display_name: profile.display_name || 'Athlete',
              account_created_at: profile.account_created_at,
            },
          ])
        );
      }

      const memberResults: Member[] = memberRows.map(member => {
        const profile = profileMap.get(member.user_id);

        return {
          user_id: member.user_id,
          role: member.role,
          display_name: profile?.display_name || 'Athlete',
          account_created_at: profile?.account_created_at ?? null,
        };
      });

      setMembers(memberResults);

      const [
        { data: statusData, error: statusError },
        { data: workoutData, error: workoutError },
      ] = await Promise.all([
        supabase
          .from('huddle_calendar_statuses')
          .select('user_id, calendar_date, status')
          .eq('huddle_id', id),

        supabase
          .from('shared_workouts')
          .select('id, user_id, workout_data')
          .eq('huddle_id', id),
      ]);

      if (statusError) throw statusError;
      if (workoutError) throw workoutError;

      setStatuses((statusData ?? []) as CalendarStatus[]);
      setWorkouts((workoutData ?? []) as SharedWorkout[]);
    } catch (error) {
      console.error('Huddle calendar error:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user, id]);

  // Refresh whenever the Huddle Calendar screen becomes active.
  useFocusEffect(
    useCallback(() => {
      if (!authLoading && user) {
        void fetchCalendar();
      }
    }, [authLoading, user, fetchCalendar])
  );

  // Listen for calendar status and workout changes in this Huddle.
  useEffect(() => {
    if (!user || !id || authLoading) return;

    const channel = supabase
      .channel(`huddle-calendar-sync-${id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'huddle_calendar_statuses',
          filter: `huddle_id=eq.${id}`,
        },
        () => {
          void fetchCalendar();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'shared_workouts',
          filter: `huddle_id=eq.${id}`,
        },
        () => {
          void fetchCalendar();
        }
      )
      .subscribe(status => {
        if (status === 'CHANNEL_ERROR') {
          console.error(
            'Huddle calendar Realtime subscription failed.'
          );
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [user, id, authLoading, fetchCalendar]);

  // Index shared workouts by member and calendar date.
  const workoutsByMemberDate = useMemo(() => {
    const result: Record<string, string[]> = {};

    workouts.forEach(item => {
      const date = getWorkoutDateKey(item.workout_data?.date);

      if (!date) return;

      const key = `${item.user_id}:${date}`;

      if (!result[key]) {
        result[key] = [];
      }

      result[key].push(
        item.workout_data.routineName || 'Completed workout'
      );
    });

    return result;
  }, [workouts]);

  // Index statuses so each member/date lookup is direct.
  const statusesByMemberDate = useMemo(() => {
    const result: Record<string, DayStatus> = {};

    statuses.forEach(item => {
      result[`${item.user_id}:${item.calendar_date}`] = item.status;
    });

    return result;
  }, [statuses]);

  // Past dates from account creation onward automatically become Skip.
  // Automatic Skip is display-only and never creates database records.
  const getMemberDay = useCallback(
    (member: Member, date: string): MemberDay => {
      const sharedWorkouts =
        workoutsByMemberDate[`${member.user_id}:${date}`] ?? [];

      const manualStatus =
        statusesByMemberDate[`${member.user_id}:${date}`];

      const accountCreatedDate = getAccountCreationDateKey(
        member.account_created_at
      );

      const automaticallySkipped =
        sharedWorkouts.length === 0 &&
        !manualStatus &&
        accountCreatedDate !== null &&
        date >= accountCreatedDate &&
        date < todayKey;

      // Completed workouts take priority over manual and automatic statuses.
      const status: DayStatus | null =
        sharedWorkouts.length > 0
          ? 'workout'
          : manualStatus ?? (automaticallySkipped ? 'skip' : null);

      return {
        member,
        status,
        workouts: sharedWorkouts,
        automaticallySkipped,
      };
    },
    [statusesByMemberDate, workoutsByMemberDate, todayKey]
  );

  const visibleMembers = useMemo(() => {
    if (selectedMemberId === 'all') return members;

    return members.filter(
      member => member.user_id === selectedMemberId
    );
  }, [members, selectedMemberId]);

  const selectedDayMembers = useMemo(
    () =>
      visibleMembers.map(member =>
        getMemberDay(member, selectedDate)
      ),
    [visibleMembers, selectedDate, getMemberDay]
  );

  const calendarCells = useMemo(() => {
    const year = displayMonth.getFullYear();
    const month = displayMonth.getMonth();

    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    return [
      ...Array(firstDay).fill(null),
      ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
    ];
  }, [displayMonth]);

  // Count each member's status independently for a calendar date.
  const getDateSummary = useCallback(
    (date: string): StatusSummary => {
      const summary: StatusSummary = {
        workout: 0,
        rest: 0,
        skip: 0,
        total: 0,
      };

      visibleMembers.forEach(member => {
        const status = getMemberDay(member, date).status;

        if (!status) return;

        summary[status] += 1;
        summary.total += 1;
      });

      return summary;
    },
    [visibleMembers, getMemberDay]
  );

  const changeMonth = (amount: number) => {
    setDisplayMonth(current =>
      new Date(
        current.getFullYear(),
        current.getMonth() + amount,
        1
      )
    );
  };

  const goToCurrentMonth = () => {
    const now = new Date();
    setDisplayMonth(new Date(now.getFullYear(), now.getMonth(), 1));
  };

  const monthLabel = displayMonth.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });

  const selectedDateLabel = parseDateKey(selectedDate).toLocaleDateString(
    'en-US',
    {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric',
    }
  );

  const isEveryone = selectedMemberId === 'all';

  const selectedSummary = useMemo(() => {
    const summary: StatusSummary = {
      workout: 0,
      rest: 0,
      skip: 0,
      total: 0,
    };

    selectedDayMembers.forEach(item => {
      if (!item.status) return;

      summary[item.status] += 1;
      summary.total += 1;
    });

    return summary;
  }, [selectedDayMembers]);

  if (authLoading || loading) {
    return (
      <View style={[styles.container, styles.centered]}>
        <ActivityIndicator color={RED} />
      </View>
    );
  }

  if (!user) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Text style={styles.emptyTitle}>Unable to load calendar</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <Pressable
          style={styles.backLink}
          onPress={() => router.back()}
        >
          <Text style={styles.backLinkText}>
            ‹  BACK TO {huddleName.toUpperCase()}
          </Text>
        </Pressable>

        <View style={styles.header}>
          <Text style={styles.eyebrow}>HUDDLE</Text>
          <Text style={styles.title}>Huddle Calendar</Text>
          <Text style={styles.subtitle}>
            See the training schedules and daily statuses of your ka-huddles.
          </Text>
        </View>

        {/* MEMBER FILTERS */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>MEMBERS</Text>

          <Pressable onPress={fetchCalendar} disabled={refreshing}>
            {refreshing ? (
              <ActivityIndicator color={RED} size="small" />
            ) : (
              <Text style={styles.refreshText}>REFRESH</Text>
            )}
          </Pressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterList}
        >
          <Pressable
            style={[
              styles.filterChip,
              isEveryone && styles.filterChipActive,
            ]}
            onPress={() => setSelectedMemberId('all')}
          >
            <Text
              style={[
                styles.filterText,
                isEveryone && styles.filterTextActive,
              ]}
            >
              EVERYONE
            </Text>
          </Pressable>

          {members.map(member => {
            const active = selectedMemberId === member.user_id;

            return (
              <Pressable
                key={member.user_id}
                style={[
                  styles.filterChip,
                  active && styles.filterChipActive,
                ]}
                onPress={() => setSelectedMemberId(member.user_id)}
              >
                <Text
                  style={[
                    styles.filterText,
                    active && styles.filterTextActive,
                  ]}
                  numberOfLines={1}
                >
                  {member.display_name}
                  {member.user_id === user.id ? ' (YOU)' : ''}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* CALENDAR */}
        <View style={styles.calendarCard}>
          <Text style={styles.cardLabel}>MONTHLY ACTIVITY</Text>

          <View style={styles.monthHeader}>
            <Pressable
              style={styles.monthButton}
              onPress={() => changeMonth(-1)}
            >
              <Text style={styles.monthArrow}>‹</Text>
            </Pressable>

            <Text style={styles.monthTitle}>{monthLabel}</Text>

            <Pressable
              style={styles.monthButton}
              onPress={() => changeMonth(1)}
            >
              <Text style={styles.monthArrow}>›</Text>
            </Pressable>
          </View>

          {(displayMonth.getFullYear() !== new Date().getFullYear() ||
            displayMonth.getMonth() !== new Date().getMonth()) && (
            <Pressable
              style={styles.currentMonthButton}
              onPress={goToCurrentMonth}
            >
              <Text style={styles.currentMonthText}>
                BACK TO CURRENT MONTH
              </Text>
            </Pressable>
          )}

          <View style={styles.weekHeader}>
            {['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'].map(day => (
              <View key={day} style={styles.calendarCell}>
                <Text style={styles.weekDay}>{day}</Text>
              </View>
            ))}
          </View>

          <View style={styles.calendarGrid}>
            {calendarCells.map((day, index) => {
              if (day === null) {
                return (
                  <View
                    key={`empty-${index}`}
                    style={styles.calendarCell}
                  />
                );
              }

              const date = formatDateKey(
                new Date(
                  displayMonth.getFullYear(),
                  displayMonth.getMonth(),
                  day
                )
              );

              const selected = selectedDate === date;
              const isToday = todayKey === date;
              const summary = getDateSummary(date);

              // Individual mode uses that member's effective status.
              const individualStatus = !isEveryone && visibleMembers[0]
                ? getMemberDay(visibleMembers[0], date).status
                : null;

              return (
                <View key={date} style={styles.calendarCell}>
                  <Pressable
                    onPress={() => setSelectedDate(date)}
                    style={({ pressed }) => [
                      styles.dayCircle,
                      isEveryone
                        ? styles.everyoneDay
                        : individualStatus === 'workout'
                          ? styles.workoutDay
                          : individualStatus === 'rest'
                            ? styles.restDay
                            : individualStatus === 'skip'
                              ? styles.skipDay
                              : styles.emptyDay,
                      isToday && styles.today,
                      selected && styles.daySelected,
                      pressed && styles.dayPressed,
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayNumber,
                        !isEveryone &&
                          individualStatus === 'workout' &&
                          styles.dayNumberLight,
                      ]}
                    >
                      {day}
                    </Text>
                  </Pressable>

                  {/* EVERYONE: segmented distribution bar */}
                  {isEveryone && summary.total > 0 && (
                    <View style={styles.distributionBar}>
                      {STATUS_ORDER.map(status => {
                        const count = summary[status];

                        if (count === 0) return null;

                        return (
                          <View
                            key={status}
                            style={[
                              styles.distributionSegment,
                              {
                                backgroundColor: getStatusColor(status),
                                flex: count,
                              },
                            ]}
                          />
                        );
                      })}
                    </View>
                  )}

                  {/* INDIVIDUAL: small status indicator */}
                  {!isEveryone && individualStatus && (
                    <View
                      style={[
                        styles.individualMarker,
                        {
                          backgroundColor:
                            getStatusColor(individualStatus),
                        },
                      ]}
                    />
                  )}
                </View>
              );
            })}
          </View>

          {/* LEGEND */}
          <View style={styles.legend}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: RED }]} />
              <Text style={styles.legendText}>Workout</Text>
            </View>

            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: REST }]} />
              <Text style={styles.legendText}>Rest</Text>
            </View>

            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: GOLD }]} />
              <Text style={styles.legendText}>Skip</Text>
            </View>

            <View style={styles.legendItem}>
              <View style={styles.todayLegendDot} />
              <Text style={styles.legendText}>Today</Text>
            </View>
          </View>

          <Text style={styles.calendarHint}>
            {isEveryone
              ? 'Each bar shows the proportion of member statuses for that date.'
              : 'Dates from the member’s account creation date onward automatically show Skip when no workout or manual status was recorded. Earlier dates remain unmarked.'}
          </Text>
        </View>

        {/* DAILY OVERVIEW */}
        <View style={styles.detailsHeader}>
          <View style={styles.detailsTitleContainer}>
            <Text style={styles.sectionTitle}>DAILY OVERVIEW</Text>
            <Text style={styles.selectedDate}>{selectedDateLabel}</Text>
          </View>

          <Text style={styles.memberCount}>
            {selectedDayMembers.length}{' '}
            {selectedDayMembers.length === 1 ? 'MEMBER' : 'MEMBERS'}
          </Text>
        </View>

        {/* STATUS TOTALS */}
        {isEveryone && selectedSummary.total > 0 && (
          <View style={styles.summaryCard}>
            <Text style={styles.summaryHeading}>HUDDLE STATUS SUMMARY</Text>

            <View style={styles.summaryStats}>
              {STATUS_ORDER.map(status => (
                <View key={status} style={styles.summaryStat}>
                  <Text
                    style={[
                      styles.summaryNumber,
                      { color: getStatusColor(status) },
                    ]}
                  >
                    {selectedSummary[status]}
                  </Text>
                  <Text style={styles.summaryLabel}>
                    {status === 'workout'
                      ? 'WORKOUT'
                      : status === 'rest'
                        ? 'REST'
                        : 'SKIP'}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}

        {selectedDayMembers.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No members found</Text>
          </View>
        ) : (
          <View style={styles.memberDayList}>
            {selectedDayMembers.map(item => (
              <View
                key={item.member.user_id}
                style={styles.memberDayCard}
              >
                <View style={styles.memberDayTop}>
                  <View style={styles.memberIdentity}>
                    <View
                      style={[
                        styles.statusIndicator,
                        {
                          backgroundColor: getStatusColor(item.status),
                        },
                      ]}
                    />

                    <View style={styles.memberNameContainer}>
                      <Text style={styles.memberName}>
                        {item.member.display_name}
                        {item.member.user_id === user.id ? ' (YOU)' : ''}
                      </Text>
                      <Text style={styles.memberRole}>
                        {item.member.role.toUpperCase()}
                      </Text>
                    </View>
                  </View>

                  <View
                    style={[
                      styles.statusPill,
                      {
                        borderColor: getStatusColor(item.status),
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusLabel,
                        { color: getStatusColor(item.status) },
                      ]}
                    >
                      {getStatusLabel(item.status)}
                    </Text>
                  </View>
                </View>

                {item.workouts.length > 0 && (
                  <View style={styles.workoutDetails}>
                    <Text style={styles.workoutSectionLabel}>
                      COMPLETED WORKOUTS
                    </Text>

                    {item.workouts.map((name, index) => (
                      <Text
                        key={`${item.member.user_id}-${index}`}
                        style={styles.workoutName}
                      >
                        {name}
                      </Text>
                    ))}
                  </View>
                )}

                {item.automaticallySkipped && (
                  <Text style={styles.noStatusText}>
                    No status was recorded, so this day was automatically marked as a skip day.
                  </Text>
                )}

                {!item.status && (
                  <Text style={styles.noStatusText}>
                    No calendar status has been set for this date.
                  </Text>
                )}

                {item.status &&
                  item.status !== 'workout' &&
                  !item.automaticallySkipped && (
                    <Text style={styles.statusDescription}>
                      {getStatusDescription(item.status)}
                    </Text>
                  )}
              </View>
            ))}
          </View>
        )}

        <View style={styles.footer}>
          <Text style={styles.footerText}>
            Completed workouts are automatically shown from Shared Activity.
            Manual Workout, Rest, and Skip statuses are shown here as well.
            Past dates from each member’s account creation date without a
            recorded status are automatically displayed as Skip.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#202829',
    paddingHorizontal: 20,
    paddingTop: 28,
  },
  centered: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollContent: {
    paddingBottom: 40,
  },
  backLink: {
    alignSelf: 'flex-start',
    paddingVertical: 10,
    marginTop: 45,
  },
  backLinkText: {
    color: MUTED,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.8,
    fontFamily: 'Roboto',
  },
  header: {
    marginTop: 25,
    marginBottom: 25,
  },
  eyebrow: {
    color: RED,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1.5,
    fontFamily: 'Roboto',
  },
  title: {
    color: '#F2F4F4',
    fontSize: 27,
    fontWeight: '800',
    marginTop: 7,
    fontFamily: 'Roboto',
  },
  subtitle: {
    color: MUTED,
    fontSize: 11,
    lineHeight: 17,
    marginTop: 7,
    fontFamily: 'Roboto',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    color: '#B7C0C0',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.3,
    fontFamily: 'Roboto',
  },
  refreshText: {
    color: RED,
    fontSize: 10,
    fontWeight: '700',
    fontFamily: 'Roboto',
  },
  filterList: {
    gap: 8,
    paddingBottom: 18,
  },
  filterChip: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 5,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  filterChipActive: {
    backgroundColor: 'rgba(239,68,68,0.13)',
    borderColor: RED,
  },
  filterText: {
    color: MUTED,
    fontSize: 9,
    fontWeight: '700',
    fontFamily: 'Roboto',
  },
  filterTextActive: {
    color: RED,
  },
  calendarCard: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 8,
    padding: 20,
  },
  cardLabel: {
    color: MUTED,
    fontSize: 10,
    letterSpacing: 1.5,
    marginBottom: 14,
    fontFamily: 'Roboto',
  },
  monthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  monthTitle: {
    color: '#F2F4F4',
    fontSize: 14,
    fontWeight: '700',
    fontFamily: 'Roboto',
  },
  monthButton: {
    width: 34,
    height: 34,
    borderRadius: 5,
    backgroundColor: '#202829',
    borderWidth: 1,
    borderColor: '#465051',
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthArrow: {
    color: '#F2F4F4',
    fontSize: 22,
    lineHeight: 26,
  },
  currentMonthButton: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    marginBottom: 8,
  },
  currentMonthText: {
    color: RED,
    fontSize: 9,
    fontWeight: 'bold',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  weekHeader: {
    flexDirection: 'row',
  },
  weekDay: {
    color: '#777777',
    fontSize: 10,
    fontWeight: 'bold',
    fontFamily: 'Roboto',
  },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  calendarCell: {
    width: '14.2857%',
    alignItems: 'center',
    paddingVertical: 5,
  },
  dayCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  dayNumber: {
    color: '#F2F4F4',
    fontSize: 12,
    fontFamily: 'Roboto',
  },
  dayNumberLight: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  everyoneDay: {
    backgroundColor: '#202829',
  },
  emptyDay: {
    backgroundColor: 'transparent',
  },
  workoutDay: {
    backgroundColor: RED,
  },
  restDay: {
    backgroundColor: REST,
  },
  skipDay: {
    backgroundColor: GOLD,
  },
  daySelected: {
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  today: {
    borderWidth: 1,
    borderColor: '#AAB2B2',
  },
  dayPressed: {
    opacity: 0.65,
    transform: [{ scale: 0.92 }],
  },
  distributionBar: {
    width: 29,
    height: 4,
    flexDirection: 'row',
    overflow: 'hidden',
    borderRadius: 3,
    marginTop: 4,
    gap: 1,
  },
  distributionSegment: {
    height: 4,
    borderRadius: 2,
  },
  individualMarker: {
    width: 5,
    height: 5,
    borderRadius: 3,
    marginTop: 3,
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 17,
    marginTop: 20,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  todayLegendDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    borderWidth: 1,
    borderColor: '#FFFFFF',
  },
  legendText: {
    color: '#AAAAAA',
    fontSize: 10,
    fontFamily: 'Roboto',
  },
  calendarHint: {
    color: '#777F80',
    fontSize: 9,
    lineHeight: 14,
    textAlign: 'center',
    marginTop: 16,
    fontFamily: 'Roboto',
  },
  detailsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 27,
    marginBottom: 13,
  },
  detailsTitleContainer: {
    flex: 1,
  },
  selectedDate: {
    color: '#F2F4F4',
    fontSize: 11,
    fontWeight: '700',
    marginTop: 6,
    fontFamily: 'Roboto',
  },
  memberCount: {
    color: MUTED,
    fontSize: 9,
    fontWeight: '700',
    fontFamily: 'Roboto',
  },
  summaryCard: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 8,
    padding: 15,
    marginBottom: 12,
  },
  summaryHeading: {
    color: MUTED,
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 1,
    fontFamily: 'Roboto',
  },
  summaryStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 14,
  },
  summaryStat: {
    flex: 1,
    alignItems: 'center',
  },
  summaryNumber: {
    fontSize: 22,
    fontWeight: '800',
    fontFamily: 'Roboto',
  },
  summaryLabel: {
    color: MUTED,
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 0.6,
    marginTop: 4,
    fontFamily: 'Roboto',
  },
  memberDayList: {
    gap: 10,
  },
  memberDayCard: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 8,
    padding: 14,
  },
  memberDayTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  memberIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  statusIndicator: {
    width: 9,
    height: 9,
    borderRadius: 5,
    marginRight: 10,
  },
  memberNameContainer: {
    flex: 1,
  },
  memberName: {
    color: '#F2F4F4',
    fontSize: 11,
    fontWeight: '700',
    fontFamily: 'Roboto',
  },
  memberRole: {
    color: MUTED,
    fontSize: 8,
    marginTop: 4,
    letterSpacing: 0.7,
    fontFamily: 'Roboto',
  },
  statusPill: {
    borderWidth: 1,
    borderRadius: 4,
    paddingHorizontal: 8,
    paddingVertical: 5,
  },
  statusLabel: {
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 0.5,
    fontFamily: 'Roboto',
  },
  workoutDetails: {
    borderTopWidth: 1,
    borderTopColor: '#465051',
    marginTop: 12,
    paddingTop: 10,
    gap: 6,
  },
  workoutSectionLabel: {
    color: MUTED,
    fontSize: 8,
    fontWeight: '800',
    letterSpacing: 0.8,
    marginBottom: 2,
    fontFamily: 'Roboto',
  },
  workoutName: {
    color: '#DDE2E2',
    fontSize: 10,
    fontWeight: '600',
    fontFamily: 'Roboto',
  },
  noStatusText: {
    color: MUTED,
    fontSize: 9,
    marginTop: 10,
    fontFamily: 'Roboto',
  },
  statusDescription: {
    color: MUTED,
    fontSize: 9,
    marginTop: 10,
    fontFamily: 'Roboto',
  },
  emptyCard: {
    backgroundColor: '#293233',
    borderWidth: 1,
    borderColor: '#465051',
    borderRadius: 8,
    padding: 20,
  },
  emptyTitle: {
    color: '#F2F4F4',
    fontSize: 12,
    fontWeight: '700',
    fontFamily: 'Roboto',
  },
  footer: {
    marginTop: 20,
    paddingHorizontal: 3,
  },
  footerText: {
    color: MUTED,
    fontSize: 9,
    lineHeight: 15,
    fontFamily: 'Roboto',
  },
});
