-- Account recovery (password reset codes share the OTP table) and support requests.
ALTER TABLE contact_verifications ADD COLUMN purpose text NOT NULL DEFAULT 'verify' CHECK (purpose IN ('verify','reset'));

CREATE TABLE support_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  reply_to text,                          -- contact the sender chose to give; erased with the request (retention job)
  category text NOT NULL CHECK (category IN ('help','verification','abuse','privacy','country','other')),
  message text NOT NULL,
  locale text NOT NULL DEFAULT 'en',
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','answered','closed')),
  handled_by uuid REFERENCES users(id),
  handler_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  handled_at timestamptz
);
CREATE INDEX support_requests_queue ON support_requests (status, created_at);
