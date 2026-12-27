# Privacy and personal data (LGPD)

What personal data the app holds, why, for how long, and how to answer a
person's request. The public summary is the page `/privacidade`
(`src/app/privacidade/page.tsx`); keep the two consistent.

**Not legal advice.** The inventory describes the code as of 2026-12-27.

## Decisions

Made by the owner on 2026-12-27, except where noted:

| Topic | Decision |
| --- | --- |
| Contact for requests, shown at `/privacidade` | hello@erikacarvalho.dev |
| Retention periods | Table in "Retention" |
| Minors | Adults only (18 or older). The app states it but does not check age |
| Legal basis for group photos | Legitimate interest, with removal on request. Recommended default, to be confirmed by the owner |

Still open: whether to publish the controller's full name (LGPD art. 9, III asks
for the controller's identification), a professional's review of the legal bases
and of the 5-year period, and the S3 bucket and region if that gallery is ever
turned on.

The LGPD does not apply to processing by a natural person for exclusively
private, non-economic purposes (art. 4, I). A group of friends may fit that;
collecting payments, or opening the app to other organizers (#214), weakens the
argument. This document assumes the law applies, which is the safer reading.

If the controller qualifies as a small processing agent (Resolution CD/ANPD
2/2022), it need not appoint a data protection officer but must offer a contact
channel (art. 11), may keep simplified records (art. 9), and gets double the
time for the full answer under art. 19, II (art. 14). Whether an individual
running this app qualifies is for a lawyer to confirm.

## What is stored

Database (PostgreSQL on Neon):

| Data | Where | Source |
| --- | --- | --- |
| Name, e-mail, Google account ID | `User` | Google sign-in (the name can be edited) |
| City, state, WhatsApp | `User` | Typed by the person, in the profile or the travel form |
| Consent to payment reminders, with its date | `User.paymentReminderConsentAt` | The person |
| Trips the person belongs to, role, function and its description | `TripMember`, `MemberTitle` | Invitation; trip admins |
| Travel dates, periods, origins, transport and ride choices | `TravelInfo` | The person |
| Amounts, due dates, status, Asaas identifiers and links, payment type | `Charge`, `ChargeInstallment`, `PaymentEvent` | Trip admins; Asaas |
| Who joined through which invitation, and when | `Invitation`, `InvitationAcceptance` | The app |
| Address each reminder was sent to, and its state | `Notification` | The app |
| Photo's uploader and caption (S3 gallery) | `Photo` | The person |

Elsewhere:

- **Session cookie:** encrypted token with the user's ID, valid for up to 7
  days. The app has no analytics or advertising cookies.
- **S3 bucket** (only with `PHOTOS_ENABLED`): photos re-encoded without EXIF
  data, so without GPS position.
- **Server logs** (Vercel): event names, IDs and error classes. The app's own
  log lines leave out names, e-mails, phone numbers and error messages.

**Not stored:** passwords, card data, and CPF. The payer gives the CPF and card
to Asaas on its payment page; the app's old CPF column was dropped by migration
`20261201000000_asaas_installment_links`. Asaas webhooks are reduced to
identifiers before they are saved.

The app asks for no sensitive data (art. 5, II), but free text, captions and
photos can reveal some.

## Who can see it

| Data | Visible to |
| --- | --- |
| Name, e-mail, role | every member of the same trip |
| WhatsApp | people in the ride lists that concern the viewer; trip admins ([ride-lists.md](ride-lists.md)) |
| Travel details | trip admins; others only through those lists |
| Charges | the person and the trip's admins, who can also export names and balances as CSV |
| Photos | every member of the trip |
| Everything | whoever has access to the Neon, Vercel, Asaas, Resend, Google Cloud and AWS accounts |

Archiving a trip keeps all of this visible to its members.

## Who receives it

| Service | Receives | Purpose |
| --- | --- | --- |
| Google (sign-in) | The sign-in itself | Authentication |
| Google Drive | Nothing from the app, which only reads the folder the group shared with it | Gallery |
| Asaas | Trip, plan and participant's names, amount, charge ID. The payer gives the rest to Asaas directly | Payments |
| Resend | E-mail, name, trip, plan, links | Payment and transport reminders |
| Vercel | All traffic, and logs | Hosting |
| Neon | The whole database | Database |
| AWS S3 | Photos, if that gallery is on | Gallery |

Opening a WhatsApp link hands the number or message to WhatsApp, by the user's
own action.

Production data is on Neon in the United States (`us-east-2`), so there is an
international transfer (LGPD arts. 33 to 36). **To do:** review each provider's
data processing terms and record which transfer mechanism applies.

## Purposes and legal bases

| Purpose | Basis (LGPD art. 7) |
| --- | --- |
| Account, membership and trip organization | V, performance of a contract the person asked for |
| Contact and travel details shared for rides | V. The person decides whether to join a list |
| Charges and payment records | V; VI, exercise of rights, for keeping them afterwards |
| Payment reminders by e-mail | I, consent, withdrawn at `/settings/notifications` |
| Transport reminders by e-mail (sent by an admin, without separate consent) | IX, legitimate interest: a message about the trip itself |
| Security logs and failure alerts | IX, legitimate interest |
| Group photos | IX, legitimate interest: a private gallery, seen only by the trip's members. Consent would need a record from every person shown, including those who did not upload. Anyone shown can object, and the photo is removed |

## Retention

**Nothing is deleted automatically today.** `/privacidade` promises these periods,
so run "Periodic clean-up" by hand at least once a month until it is automated.

| Data | Period |
| --- | --- |
| Account, contact details | Until the person asks for deletion |
| Travel details | 12 months after the trip ends |
| Trips and memberships | While the group wants the history, or until deletion is requested |
| Charges, installments, payment events | 5 years after the last payment |
| Reminders (`Notification`) | 12 months |
| Invitations no longer pending | 12 months |
| Cron runs (`CronRun`, no personal data) | 90 days |
| Photos | Until the uploader, an admin or a person shown asks for removal |

`User` has no creation or last-access date, so inactive accounts cannot be
found yet.

**Backups:** Neon keeps a history window for restores, whose length depends on
the plan (its documentation lists up to 6 hours on Free, 7 days on Launch and 30
days on Scale). Deleted data stays recoverable for that long. Check the window
set for the production project, and any extra branch or dump, which last until
someone deletes them. After restoring a backup, repeat the deletions made since:
keep a list of the deleted user IDs and dates, with nothing else.

**Providers** follow their own periods. Asaas has its own legal duties over
payment records. Check the Resend and Vercel periods in each account.

## Answering a request

A person may ask for confirmation, access, correction, portability, deletion and
information about sharing, and may withdraw consent (art. 18). A simplified
confirmation or access is due immediately, and the full statement within 15 days
(art. 19).

1. **Record** the date, the request and the outcome.
2. **Confirm identity:** the request must come from the account's Google e-mail,
   or be confirmed from it. Never ask for documents that are not needed.
3. Find the person's ID: `SELECT id FROM "User" WHERE email = 'person@example.com';`
4. Follow the matching section below, and answer from hello@erikacarvalho.dev.

| Request | How |
| --- | --- |
| Correction | The person edits name, city, state and WhatsApp in the profile. The e-mail comes from Google and is changed only in the database |
| Withdraw reminder consent | `/settings/notifications`; it cancels queued reminders too |
| Remove one photo | The uploader or an admin in the S3 gallery; the folder's owner in Drive |
| Access or copy | "Export" |
| Deletion | "Delete or anonymize" |

There is no self-service button for export or deletion. Both run on the
production database, by the owner.

### Export

Returns one JSON document. Replace `USER_ID`. Send it only to the account's
e-mail, and delete your copy afterwards.

<!-- sql:export -->
```sql
SELECT jsonb_pretty(jsonb_build_object(
  'account', (SELECT to_jsonb(u) - 'sessionVersion' FROM "User" u WHERE u.id = 'USER_ID'),
  'trips', (SELECT jsonb_agg(jsonb_build_object(
      'trip', t.name, 'startsAt', t."startsAt", 'endsAt', t."endsAt", 'role', m.role,
      'functions', (SELECT jsonb_agg(jsonb_build_object('title', mt.title, 'description', mt.description))
                    FROM "MemberTitle" mt WHERE mt."memberId" = m.id),
      'travel', (SELECT to_jsonb(ti) - 'id' - 'memberId' FROM "TravelInfo" ti WHERE ti."memberId" = m.id),
      'charges', (SELECT jsonb_agg(jsonb_build_object(
          'plan', p.name, 'amountCents', c."amountCents", 'dueAt', c."dueAt", 'paidAt', c."paidAt",
          'status', c.status, 'reminderDay', c."reminderDay",
          'installments', (SELECT jsonb_agg(to_jsonb(i) - 'id' - 'chargeId' ORDER BY i.number)
                           FROM "ChargeInstallment" i WHERE i."chargeId" = c.id),
          'reminders', (SELECT jsonb_agg(jsonb_build_object('to', n.recipient, 'scheduledFor', n."scheduledFor",
                                         'sentAt', n."sentAt", 'status', n.status))
                        FROM "Notification" n WHERE n.kind = 'PAYMENT_REMINDER' AND n."referenceId" = c.id)))
        FROM "Charge" c JOIN "PaymentPlan" p ON p.id = c."paymentPlanId" WHERE c."memberId" = m.id)))
    FROM "TripMember" m JOIN "Trip" t ON t.id = m."tripId" WHERE m."userId" = 'USER_ID'),
  'invitationsAccepted', (SELECT jsonb_agg(jsonb_build_object('trip', t.name, 'acceptedAt', a."acceptedAt"))
    FROM "InvitationAcceptance" a JOIN "Invitation" i ON i.id = a."invitationId"
    JOIN "Trip" t ON t.id = i."tripId" WHERE a."userId" = 'USER_ID'),
  'photos', (SELECT jsonb_agg(jsonb_build_object('trip', t.name, 'caption', ph.caption))
    FROM "Photo" ph JOIN "Trip" t ON t.id = ph."tripId" WHERE ph."uploadedById" = 'USER_ID')
));
```

Attach the photos themselves if asked, and add the "Who receives it" and
"Retention" information for a full statement.

### Delete or anonymize

People with charges are anonymized, so that the trip's accounts still add up
without saying whose they were. Everyone else is deleted.

Before running it:

1. **Only admin of a trip?** Make someone else an admin first ("Gerenciar
   acesso"). This query lists those trips:

   <!-- sql:sole-admin -->
   ```sql
   SELECT t.name FROM "TripMember" m JOIN "Trip" t ON t.id = m."tripId"
   WHERE m."userId" = 'USER_ID' AND m.role = 'ADMIN' AND NOT EXISTS (
     SELECT 1 FROM "TripMember" o
     WHERE o."tripId" = m."tripId" AND o.role = 'ADMIN' AND o."userId" <> m."userId");
   ```

2. **Open charges?** Settle or cancel them, and deactivate their links in Asaas.
3. **Photos in the S3 gallery?** Delete them in the gallery, which removes the
   files too. The script stops if any are left. Photos in Drive are removed there.
4. Note the time, as the restore point.

Replace `USER_ID` and run everything at once. It is irreversible.

<!-- sql:erase -->
```sql
BEGIN;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM "User" WHERE id = 'USER_ID') THEN
    RAISE EXCEPTION 'User not found';
  END IF;
  IF EXISTS (SELECT 1 FROM "Photo" WHERE "uploadedById" = 'USER_ID') THEN
    RAISE EXCEPTION 'Delete the photos in the gallery first';
  END IF;
  IF EXISTS (SELECT 1 FROM "Charge" c JOIN "TripMember" m ON m.id = c."memberId"
             WHERE m."userId" = 'USER_ID' AND c.status IN ('PENDING', 'OVERDUE')) THEN
    RAISE EXCEPTION 'Settle or cancel the open charges first';
  END IF;
  IF EXISTS (SELECT 1 FROM "TripMember" m WHERE m."userId" = 'USER_ID' AND m.role = 'ADMIN'
             AND NOT EXISTS (SELECT 1 FROM "TripMember" o WHERE o."tripId" = m."tripId"
                             AND o.role = 'ADMIN' AND o."userId" <> m."userId")) THEN
    RAISE EXCEPTION 'Make someone else an admin first';
  END IF;
END $$;

-- Reminders keep their dates and state, without the address.
UPDATE "Notification" SET recipient = 'removed',
  status = CASE WHEN status = 'PENDING' THEN 'CANCELLED'::"NotificationStatus" ELSE status END
WHERE kind = 'PAYMENT_REMINDER' AND "referenceId" IN (
  SELECT c.id FROM "Charge" c JOIN "TripMember" m ON m.id = c."memberId" WHERE m."userId" = 'USER_ID');

DELETE FROM "TravelInfo" WHERE "memberId" IN (SELECT id FROM "TripMember" WHERE "userId" = 'USER_ID');
DELETE FROM "MemberTitle" WHERE "memberId" IN (SELECT id FROM "TripMember" WHERE "userId" = 'USER_ID');
DELETE FROM "InvitationAcceptance" WHERE "userId" = 'USER_ID';
UPDATE "Invitation" SET "acceptedById" = NULL WHERE "acceptedById" = 'USER_ID';

-- Memberships with charges stay, to keep the accounts.
DELETE FROM "TripMember" m WHERE m."userId" = 'USER_ID'
  AND NOT EXISTS (SELECT 1 FROM "Charge" c WHERE c."memberId" = m.id);
UPDATE "TripMember" SET role = 'MEMBER' WHERE "userId" = 'USER_ID';

-- Without charges the account goes; otherwise it is anonymized and signed out.
DELETE FROM "User" u WHERE u.id = 'USER_ID'
  AND NOT EXISTS (SELECT 1 FROM "TripMember" m WHERE m."userId" = u.id);
UPDATE "User" SET name = 'Pessoa removida', email = 'removed-' || id || '@deleted.invalid',
  "googleSubject" = NULL, city = NULL, state = NULL, whatsapp = NULL,
  "paymentReminderConsentAt" = NULL, "emailVerifiedAt" = NULL, "sessionVersion" = "sessionVersion" + 1
WHERE id = 'USER_ID';

COMMIT;
```

If it stops with an error, run `ROLLBACK;`, fix the cause and start again.

Afterwards:

- The app has nothing linking the records to the person, but Asaas still does
  (the payment link's description holds the participant's name, and its records
  the payer's data). While that link exists the data is pseudonymized rather
  than anonymous. Ask Asaas about what can be removed.
- Ask Resend's dashboard or support about the e-mails already sent.
- The person's name may remain in text others wrote, CSV exports that admins
  downloaded, and photos in Drive.
- An anonymized member still counts in the trip, and may show as missing
  transport details. An e-mail to its address goes nowhere.
- Signing in with the same Google account creates a new, empty account.

### Periodic clean-up

Covers travel details, reminders, invitations and cron runs. Charges older than 5
years need a separate review, since other records depend on them.

<!-- sql:cleanup -->
```sql
DELETE FROM "TravelInfo" ti USING "TripMember" m, "Trip" t
WHERE m.id = ti."memberId" AND t.id = m."tripId" AND t."endsAt" < now() - interval '12 months';
DELETE FROM "Notification" WHERE "scheduledFor" < now() - interval '12 months';
DELETE FROM "Invitation" WHERE "expiresAt" < now() - interval '12 months';
DELETE FROM "CronRun" WHERE "startedAt" < now() - interval '90 days';
```

## Security incident

If personal data leaks, is lost or is accessed by someone who should not:

1. **Contain:** rotate the affected keys (`AUTH_SECRET` signs everyone out and
   makes pending invitation links impossible to copy again), revoke access, and
   keep the logs, which expire quickly on Vercel.
2. **Assess** which data and people were affected and what harm could follow.
3. **Notify** the ANPD and the people affected when there may be relevant risk or
   harm (art. 48). Resolution CD/ANPD 15/2024 sets the deadline: three business
   days from learning of it, doubled for small agents. Confirm on the ANPD site.
4. **Record** the incident, the decision and the fixes, even when not notifying.

## Keeping this current

Update this file and `/privacidade` in the same pull request as any change that
stores a new personal field, sends data to a new service, or changes who can see
something.

## Sources

- [LGPD, Lei 13.709/2018](https://www2.camara.leg.br/legin/fed/lei/2018/lei-13709-14-agosto-2018-787077-normaatualizada-pl.html)
- [Resolution CD/ANPD 2/2022, small processing agents](https://www.gov.br/anpd/pt-br/acesso-a-informacao/institucional/atos-normativos/regulamentacoes_anpd/resolucao-cd-anpd-no-2-de-27-de-janeiro-de-2022)
- [Neon: history window](https://neon.com/docs/introduction/history-window)
