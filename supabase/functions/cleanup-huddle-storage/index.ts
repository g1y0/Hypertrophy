
import { createClient } from 'npm:@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers':
    'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(
      JSON.stringify({ error: 'Method not allowed.' }),
      {
        status: 405,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    );
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const authHeader = req.headers.get('Authorization');

    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(
        JSON.stringify({ error: 'Authentication required.' }),
        {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        },
      );
    }

    const token = authHeader.slice(7);

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);

    if (authError || !user) {
      return new Response(
        JSON.stringify({ error: 'Invalid authentication.' }),
        {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        },
      );
    }

    // Only retrieve this user's queued Huddle photos.
    const { data: queuedFiles, error: queueError } = await supabase
      .from('account_deletion_storage_queue')
      .select('id, bucket_id, object_path')
      .eq('user_id', user.id)
      .eq('bucket_id', 'huddle-photos');

    if (queueError) {
      throw queueError;
    }

    if (!queuedFiles || queuedFiles.length === 0) {
      return new Response(
        JSON.stringify({
          success: true,
          deleted: 0,
          message: 'No Huddle photos need cleanup.',
        }),
        {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        },
      );
    }

    const paths = queuedFiles.map((file) => file.object_path);

    // Remove the queued photos from private Storage.
    const { error: storageError } = await supabase.storage
      .from('huddle-photos')
      .remove(paths);

    if (storageError) {
      throw storageError;
    }

    // Remove queue entries only after Storage cleanup succeeds.
    const ids = queuedFiles.map((file) => file.id);

    const { error: deleteError } = await supabase
      .from('account_deletion_storage_queue')
      .delete()
      .in('id', ids)
      .eq('user_id', user.id);

    if (deleteError) {
      throw deleteError;
    }

    return new Response(
      JSON.stringify({
        success: true,
        deleted: paths.length,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    );
  } catch (error) {
    console.error('Huddle storage cleanup error:', error);

    return new Response(
      JSON.stringify({
        error: error instanceof Error
          ? error.message
          : 'Storage cleanup failed.',
      }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      },
    );
  }
});
