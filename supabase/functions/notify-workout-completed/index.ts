
import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const jsonResponse = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  });

// Convert workout duration (seconds) into readable text.
const formatDuration = (duration: number): string => {
  const totalMinutes = Math.round(duration / 60);

  if (totalMinutes < 1) {
    return 'less than a minute';
  }

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  const parts: string[] = [];

  if (hours > 0) {
    parts.push(
      `${hours} hour${hours === 1 ? '' : 's'}`
    );
  }

  if (minutes > 0) {
    parts.push(
      `${minutes} minute${minutes === 1 ? '' : 's'}`
    );
  }

  return parts.join(' and ');
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const authorization = req.headers.get('Authorization');

    if (!authorization) {
      return jsonResponse(
        { error: 'Missing authorization header' },
        401
      );
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: {
        headers: { Authorization: authorization },
      },
    });

    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser();

    if (authError || !user) {
      return jsonResponse({ error: 'Unauthorized' }, 401);
    }

    const { workoutId } = await req.json();

    if (!workoutId || typeof workoutId !== 'string') {
      return jsonResponse({ error: 'Invalid workoutId' }, 400);
    }

    const admin = createClient(supabaseUrl, serviceRoleKey);

    // Find the shared workout and its details.
    const { data: sharedWorkouts, error: sharedError } = await admin
      .from('shared_workouts')
      .select('huddle_id, workout_data')
      .eq('workout_id', workoutId)
      .eq('user_id', user.id);

    if (sharedError) throw sharedError;

    if (!sharedWorkouts?.length) {
      return jsonResponse({
        success: true,
        message: 'No shared workouts found.',
        notificationsSent: 0,
      });
    }

    // Get the workout details.
    const workoutData = sharedWorkouts[0].workout_data;

    const routineName =
      typeof workoutData?.routineName === 'string' &&
      workoutData.routineName.trim()
        ? workoutData.routineName.trim()
        : 'a workout';

    const duration =
      typeof workoutData?.duration === 'number' &&
      Number.isFinite(workoutData.duration) &&
      workoutData.duration >= 0
        ? formatDuration(workoutData.duration)
        : 'an unknown amount of time';

    // Retrieve the completing member's display name.
    const { data: profile, error: profileError } = await admin
      .from('profiles')
      .select('display_name')
      .eq('id', user.id)
      .maybeSingle();

    if (profileError) throw profileError;

    const memberName =
      profile?.display_name?.trim() || 'A Huddle member';

    // Find the Huddles where this workout was shared.
    const huddleIds = [
      ...new Set(sharedWorkouts.map(row => row.huddle_id)),
    ];

    // Find the other members of those Huddles.
    const { data: members, error: membersError } = await admin
      .from('huddle_members')
      .select('user_id, huddle_id')
      .in('huddle_id', huddleIds)
      .neq('user_id', user.id);

    if (membersError) throw membersError;

    if (!members?.length) {
      return jsonResponse({
        success: true,
        message: 'No other Huddle members to notify.',
        notificationsSent: 0,
      });
    }

    const recipientIds = [
      ...new Set(members.map(member => member.user_id)),
    ];

    // Retrieve the recipients' registered Expo push tokens.
    const { data: tokens, error: tokensError } = await admin
      .from('device_push_tokens')
      .select('user_id, expo_push_token')
      .in('user_id', recipientIds);

    if (tokensError) throw tokensError;

    if (!tokens?.length) {
      return jsonResponse({
        success: true,
        message: 'No registered push tokens found.',
        notificationsSent: 0,
      });
    }

    const tokenUsers = new Set(
      tokens.map(token => token.user_id)
    );

    // Create the personalized notification.
    const notificationBody =
      `A ka-huddle "${memberName}" completed their workout: ` +
      `"${routineName}" in ${duration}!`;

    // Include the Huddle ID so the app can open the correct Huddle.
    const messages = members.flatMap(member => {
      const userTokens = tokens.filter(
        token => token.user_id === member.user_id
      );

      return userTokens.map(token => ({
        to: token.expo_push_token,
        sound: 'default',
        title: 'Workout completed',
        body: notificationBody,
        data: {
          huddleId: member.huddle_id,
          workoutId,
        },
        priority: 'high',
        channelId: 'default',
      }));
    });

    if (!messages.length) {
      return jsonResponse({
        success: true,
        message: 'No matching push tokens found.',
        notificationsSent: 0,
      });
    }

    // Expo accepts batches of up to 100 messages.
    const tickets: unknown[] = [];

    for (let i = 0; i < messages.length; i += 100) {
      const batch = messages.slice(i, i + 100);

      const expoResponse = await fetch(
        'https://exp.host/--/api/v2/push/send',
        {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Accept-encoding': 'gzip, deflate',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(batch),
        }
      );

      const expoResult = await expoResponse.json();

      if (!expoResponse.ok) {
        throw new Error(
          `Expo push request failed: ${JSON.stringify(expoResult)}`
        );
      }

      tickets.push(...(expoResult.data ?? []));
    }

    const errors = tickets.filter(
      (ticket: any) => ticket.status === 'error'
    );

    console.log('Workout notification result:', {
      workoutId,
      memberName,
      routineName,
      duration,
      recipients: tokenUsers.size,
      messages: messages.length,
      errors,
    });

    return jsonResponse({
      success: true,
      notificationsSent: messages.length,
      failed: errors.length,
    });
  } catch (error) {
    console.error('notify-workout-completed error:', error);

    return jsonResponse(
      {
        error:
          error instanceof Error
            ? error.message
            : 'An unexpected error occurred.',
      },
      500
    );
  }
});
