-- Avis 3/3 : tâche planifiée toutes les heures (minute 23). À exécuter en dernier,
-- une fois la fonction review-deadlines en ligne. Même appel et mêmes en-têtes que purge-labels-daily.
SELECT cron.schedule(
  'review-deadlines-hourly',
  '23 * * * *',
  $cmd$
  SELECT net.http_post(
    url := 'https://kfnggqhawjvzgajakbgd.supabase.co/functions/v1/review-deadlines',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImtmbmdncWhhd2p2emdhamFrYmdkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjgzOTYwODksImV4cCI6MjA4Mzk3MjA4OX0.zOo2Hee8uV4FobAsUzGc2ODkGuNdbHAJ6pGAWXtc8Go',
      'x-cron-secret', (SELECT secret FROM public.webhook_secrets WHERE name = 'cron_secret')
    ),
    body := '{}'::jsonb
  ) AS request_id;
  $cmd$
);
