---
title: 'Source-fidelity review: PRD v2 vs 26 Oct 2026 discovery transcript and brief'
reviewed: 'prd.md (version 2), addendum.md'
sources:
  - 'docs/discovery/27-10-26/raw notes.docx (plain-text extract; auto-transcribed Ukrainian)'
  - 'docs/discovery/27-10-26/brief.md (identical to the _bmad-output briefs copy)'
  - 'docs/discovery/27-10-26/open-questions.md (identical to the copy in this folder)'
date: '2026-10-28'
---

# Source-fidelity review

## Verdict

The PRD is largely faithful to the transcript. 86 of the 105 citations checked hold up, and most of the PRD's own inventions already carry `[ASSUMPTION]` tags. No critical findings. Two high findings put content in the client's mouth. **Manual cash and check recording** (OQ-1, the top open question) appears in the Vision and §4.7 as part of what the client listed. The **On-site contact** definition cites T 1:10:10, but the client said the opposite there: the spouse or manager may be the person who pays. Four medium findings cover narrow questions read too broadly, or tentative and ambiguous answers given as fixed rules (FR-55 export, BR-3 billing period, BR-14 retention, Photos on Invoices). All 13 Module 5 open questions appear among the PRD's OQs.

## Citation check summary

| | Count |
|---|---|
| Citations checked | **105** (spread over §0–§8, §11, Glossary, NFRs, BRs, addendum; all §7 and §8.2 rows) |
| Held (turn exists, client speaking or answering the question, supports the claim) | **86** |
| Partially held (supported in substance, but the claim adds unsourced detail, generalises a narrower question, or turns a tentative answer into a firm one) | **15** |
| Not supported or contradicted | **4** |

| Severity | Count |
|---|---|
| Critical | 0 |
| High | 2 |
| Medium | 4 |
| Low | 6 |

Every timestamp the PRD cites exists in the transcript, and each one is a client (Alevtyna Korolova) turn, except T 1:23:00. The PRD labels that one correctly as the team's suggestion (Diana Lukashchuk). Several turns share a timestamp (for example 1:09:19, 1:19:13, 1:24:42), and the PRD always cited the client turn.

## Findings

### HIGH-1: Manual cash or check recording is presented as client-sourced

- **PRD location:** §1 Vision bullet "payment, online by link or recorded as cash or check (T 57:49)", under "the paperwork the client listed (T 1:14:48, T 1:44:12)". Also the §4.7 description: "Otherwise it's sent without one, or simply recorded as paid in cash or by check (T 44:08, T 58:30, T 1:27:33)".
- **Evidence:** none of the cited turns mentions recording a payment by hand. T 57:49 is about online payment only: «Так це ж ідея і була що зробити це максимально ремоутлі… він йому просто прислав лінку, а він… заплатив» ("the whole idea was to make it as remote as possible… he just sent a link and the customer paid"). The client's own MVP list at T 1:44:12 ends «Пейменти і калькуляція ревенів по роботі» ("payments and revenue calculation per job"), with no manual method. Cash and checks come up only as **today's offline practice** (T 27:03, T 48:16: «оплата або готівкою або чеком по факту виконання», "payment in cash or by check on completion"). They never come up as an app feature.
- **Why it matters:** the PRD itself treats this as OQ-1, a *Data model* blocker tagged `[ASSUMPTION — OQ-1]` in FR-51. In the Vision and §4.7 text, design and dev readers see it as client-confirmed scope.
- **Fix:** in §1, drop "or recorded as cash or check (T 57:49)", or tag it `[ASSUMPTION — OQ-1]`. In §4.7, cite only the online-link part, and tag the "sent without online payment" and "recorded as paid" fallbacks with `[ASSUMPTION — OQ-8, OQ-1]`.

### HIGH-2: The On-site contact definition contradicts its cited source

- **PRD location:** Glossary "On-site contact: … receives the work but **doesn't pay**, for example a spouse or property manager (T 1:10:10)". Also FR-11: "Documents are emailed to the Customer's email, not to the On-site contact's".
- **Evidence:** at T 1:10:10 the client says «може бути замовник. Але людина, яка безпосередньо там приймає ці послуги, **оплачується послуги** і це може бути його дружина або чоловік, або ще хтось. Або як клієнт фігурує… власник якоїсь фірми, але ці роботи приймає його менеджер» ("there may be the customer, but the person who actually receives the services **and pays for them** may be his wife or husband or someone else. Or the customer is a company owner, but his manager accepts the work"). So the second person can be the **payer**. The PRD's own JTBD in §2.2, citing the same timestamp, says "the wife who pays".
- **Why it matters:** this decides who gets the Invoice link and who the Customer record's email belongs to. The PRD's routing rule (FR-11) rests on a definition that the cited turn contradicts.
- **Fix:** redefine the term as a second person on the card who may receive the work **and/or pay**. Drop "doesn't pay" from the cited definition. Restate OQ-3's last clause as a client-raised scenario ("the client said the payer may be the spouse or manager, T 1:10:10; who receives Estimate and Invoice links?"). Keep FR-11's routing as `[ASSUMPTION — OQ-3]`.

### MED-1: FR-55's "no export of its own" stretches a narrower answer, and the payments-summary answer is missing

- **PRD location:** FR-55: "The product builds no export of its own (T 1:42:34)". Also §8.2 "data export — Rejected".
- **Evidence:** T 1:42:34 answers Liliia's question about what happens to a provider's data **when they stop using the product** («Якщо майстер перестане користуватися…»). Answer: «хай руками тоді переписують… Або короче хай платить» ("let them copy it by hand… or just keep paying"). That supports the §7 non-goal (no exit export), not a general ban on exports. The direct question about a simple dated list of received payments for tax purposes (Tetiana, 1:37:27) got this at T 1:38:39: «наскільки дозволятиме… здається, воно дозволяє експортувати… **в ідеалі так**. Всі отримані платежі логаються, зберігаються. Їх можна подивитися» ("as far as [the gateway] allows… I think it allows exporting… **ideally yes**: all received payments are logged, stored and viewable").
- **Fix:** cite T 1:42:34 only for the exit-export non-goal. Restate FR-55 as "export via the gateway's tools if available (T 1:38:39); an in-app export isn't planned `[ASSUMPTION]`". Consider adding a period total (received this month) to the Payments log, or an OQ for it. The client said "ideally yes" to a dated, monthly payments summary.

### MED-2: BR-3 says "billing period unknown", but the cited quote says "per month"

- **PRD location:** BR-3, OQ-6. FR-6 refers to BR-3.
- **Evidence:** the same turn BR-3 quotes, T 1:52:32: «хай три-три долара **на місяць**» ("let's say three-three dollars **a month**"). Also T 1:07:26, Yehor: «модель така, що отримаємо **щомісячну** підписку» ("the model is a **monthly** subscription"), answered by the client at 1:07:27 «Угу» and 1:07:40 «тільки тут підписка» ("only the subscription"). The price is rightly flagged as ambiguous. The quote is also tentative («хай», "let's say"), and it answered a willingness-to-pay question from Marta.
- **Fix:** BR-3: "monthly (T 1:07:26–1:07:40, T 1:52:32); annual option unknown". Narrow OQ-6 to the price amount and whether to offer an annual plan, and note that the price was a placeholder («хай…»).

### MED-3: BR-14 lists "at least 2 years" as a client number, but the client described a visible window

- **PRD location:** BR-14 ("**At least 2 years** accessible", in the table "Numbers and rules from the client", with no `[ASSUMPTION]` tag). NFR-19 does tag it.
- **Evidence:** T 51:40: «Навіть якщо вони не актуальні, я б не хотіла, щоб вони видалялися. Але давайте поки візьмемо 2 роки — це те, що йому буде доступне при скролінгу» ("even if they're no longer relevant, I wouldn't want them deleted. But for now let's take 2 years: that's what will be **available to him when scrolling**"). This reads more like a visible window in lists than a minimum retention period. That's the opposite of the PRD's default.
- **Fix:** tag BR-14 `[ASSUMPTION — OQ-12]`, as NFR-19 is. Quote "available when scrolling" in OQ-12 so the client sees both readings.

### MED-4: The client said Photos "must be" on Invoices; the PRD makes them optional with no OQ

- **PRD location:** Glossary "Invoice … with optional Photos". FR-39 ("can attach"), with T 32:13 cited as support.
- **Evidence:** T 32:13, answering the fake-invoice question: «в інвойсах **має бути** прилінкована там фотографія до і після. І ця лінка на оплату» ("invoices **must have** a before-and-after photo attached, and the payment link"). That frames the photos as the anti-fraud and anti-claim measure. Elsewhere the client uses "can": T 44:08 «в інвойс він **може** приаттачити оці фотографії» ("he can attach these photos to the invoice"). At T 1:44:12, invoices «ще містять цей фотки до і після» ("also contain these before-and-after photos"). UJ-5 (Rosa's mowing Invoice, no Photos) relies on them being optional.
- **Fix:** keep Photos optional as the default, but tag it `[ASSUMPTION]` and add an OQ: "Are Before/After Photos required to send an Invoice? (T 32:13 'має бути' vs T 44:08 'може')". Don't cite T 32:13 as support for "optional".

### LOW-1: §8.2 applies an invoice-only answer to all sending

- **PRD location:** §8.2 row "Sending by text message: Not chosen for v1. The client chose email (T 1:27:33)."
- **Evidence:** T 1:27:22, Marta's question was about **invoices** only: «клієнт, коли надсилає цей інвойс, це відбувається за номером телефону чи на електронну пошту» ("when he sends this invoice, is it by phone number or email?"). Answer at T 1:27:33: «На електронну пошту» ("By email"). FR-28 already handles this correctly ("the client confirmed email for Invoices only"). The §8.2 row doesn't.
- **Fix:** in the row, say "for Invoices (T 1:27:33); for Estimates, unconfirmed (OQ-3)". The brief lists this item as "Rejected". The PRD's softer "Not chosen" is more accurate, so update the brief to match.

### LOW-2: Unsourced detail attached to client citations

Each of these is substantively right, but the cited turn doesn't contain the detail added. Either tag the detail or trim the citation.

| PRD location | Claim beyond the source | Transcript |
|---|---|---|
| §2.2 JTBD (T 27:03) | "in a couple of minutes" | The client wants remote payment, «щоб… не треба було домовлятися про цей візит» ("so no visit has to be arranged"). No time is given. |
| §2.2 JTBD (T 1:10:10) | "the dog, the gate code" | These were **Liliia's** examples at 1:09:39 («про собаку або про доступ», "about the dog or about access"). The client endorsed notes generally and added «торгується» ("haggles") and the several addresses. |
| §2.2 Social (T 36:35) | "as professional as a bigger company" | «десь виглядати професійніше» ("look more professional somehow"); no comparison was made. |
| Glossary "Payment gateway" (T 58:21) | "pays the Provider and sends receipts" | T 58:21 is only «як це буде простіше і дешевше в розробці» ("whichever is simpler and cheaper to build"). Receipts come from T 1:17:54. |
| FR-14 (T 50:02, T 50:29) | "start a new **Job**" | The client covered Invoice (50:02) and Estimate (50:29) from the customer list. Jobs came up only at 1:57:01. |
| FR-36, FR-45 (T 44:08) | "delete Drafts"; "copy any **Invoice**" | T 44:08 is about a list of documents «на яку вони були суму, коли вони були створені» ("for what sum, when created"), and «новий estimate на основі попереднього» ("a new estimate based on a previous one"). It doesn't mention deleting drafts or copying invoices. |
| FR-51 (T 48:16) | "No email and no Payout account are needed" | T 48:16 describes how customers pay today, not an app requirement. The FR is already tagged OQ-1, so remove the citation. |
| FR-63 (T 32:13) | "with a reason" | The client said only «хай заблокувати цей акаунт» ("let's block the account"), and tentatively («не знаю», "I don't know"). |
| §4.12 (T 55:43) | cited for blocking | T 55:43 is about third-party licence and ID verification, not blocking. It supports "Providers aren't verified" only. |
| §1 thesis (T 0:04) | Housecall Pro "too complex for one person" | The client named Housecall Pro as too complex **for her mid-size company** («Ми як середня компанія… заскладні типу Housecall»). She called market tools too complex for solo providers more generally later in the same turn. |

### LOW-3: Some client-backed points are tagged as assumptions (under-claiming)

These could carry citations, which would shrink the confirmation list:
- **FR-9:** a Read-only Provider can sign in and renew. T 52:11 and T 52:45: «він може зайти… Він же ж має зайти в свій акаунт, щоб поповнити… продовжити підписку» ("he can log in… he has to get into his account to top up… renew the subscription").
- **OQ-8 / FR-50:** the Provider sets up their own gateway account. T 1:09:19: «хто його налаштовує? Це в нашому випадку… буде сервіс провайдер» ("who sets it up? In our case, the service provider"). This partly answers OQ-8. Chargebacks are still open.
- **FR-38 / OQ-4:** an Invoice created straight from a Customer card. T 50:02: «може створити інвойс для клієнта з… переліку клієнтів» ("can create an invoice for a customer from the customer list"). This is evidence for "Invoice without an Estimate", though T 1:44:12 says invoices «створюються з естімейтів» ("are created from estimates"). Cite both in OQ-4.

### LOW-4: Garbled numbers worth a footnote

- **BR-16 budget, T 1:00:37:** «в десятках, там 1000 вимірів» ("in tens, there, 1000s"). "Tens of thousands" is the most plausible reading, but both the magnitude and the currency are inferred. The PRD tags only the currency.
- **BR-7, T 48:16:** «дев'яносто дев'ять і дев'ять десятих відсотка» = 99.9%. The reading is fine, but it's rhetorical. Risk 2's "Profit is wrong for 99.9% of jobs" treats it as a measured rate.
- **BR-15, T 30:55:** «півтори, 1000» ("one and a half, thousand"). Confirmed as 1,500 by Yehor at 34:15 and the client at 34:22 («Так», "Yes"). It holds.

### LOW-5: PRD vs brief

No direct contradictions in scope or numbers. Minor drift:
- **SMS:** the brief says "Rejected", the PRD says "Not chosen for v1 / revisit OQ-3". The PRD is more accurate (see LOW-1).
- **Brief Q6, "repeat billing for regular lawn, pool and cleaning customers":** the PRD has only OQ-10 (repeating **Visits**). Recurring Invoices aren't asked anywhere in the PRD.
- **Brief citation errors the PRD avoided:** the brief's success measure cites T 35:56, and its Discounts row cites T 1:32:54. Both are Yehor's turns, not the client's. The PRD correctly uses T 35:09 and T 1:33:00.
- **Budget currency:** the brief states "tens of thousands of USD" as a fact in its constraints, while its own Q9 and the PRD (BR-16) treat USD as an assumption.

### LOW-6: Tentative client wording turned into firm rules

These are acceptable as decisions, but note them for the client review:
- **T 49:25, contact import:** «Хоча ідея хороша… мабуть, не зможе, бо це буде веб» ("though the idea is good… probably can't, because it's web"). §8.2 says "Rejected: not possible from a web app". "Deferred" is closer.
- **T 1:36:34, free features:** «А потім подумаємо, ну а зараз ні» ("we'll think later, but not now"). This is consistent with the v1 "no free tier", but §7 frames it as a permanent non-goal ("Not a payments business").
- **T 1:58:34, auto-complete:** «комплітед вона **може** ставати автоматично» ("it **can** become Completed automatically"). FR-21 makes this unconditional. That's fine as a decision, but confirm it.

## Missing or under-represented client statements

| Transcript | Statement (gloss) | PRD status |
|---|---|---|
| T 1:10:10 | Spouse or manager may be the one who **pays** | Contradicted by the Glossary (HIGH-2) |
| T 32:13 | Invoices "must have" before-and-after photos | Treated as optional with no OQ (MED-4) |
| T 1:38:39 | "Ideally yes" to a dated, monthly received-payments summary | Payments log only; no period total (MED-1) |
| T 1:52:32, T 1:07:26–40 | Subscription is monthly | "Billing period unknown" (MED-2) |
| T 51:40 | 2 years = what's visible when scrolling | Read as "at least" (MED-3) |
| T 52:11–52:45 | A lapsed Provider logs in to renew | Tagged as an assumption (LOW-3) |
| T 1:09:19 | The Provider configures the gateway and pays its fees | Fees captured; configuration not cited in OQ-8 (LOW-3) |
| T 24:37 | When extra work is found, the Provider photographs it and sends it to the customer before going on | Captured in OQ-2 ("photos of the problem"). No action needed. |

## Module 5 open-questions coverage (open-questions.md → PRD §11)

All **13** are represented. The PRD's "List #" column matches.

| List # | Topic | PRD OQ | Covered? |
|---|---|---|---|
| 1 | Mark Invoice paid manually | OQ-1 | Yes |
| 2 | Own payout account; onboarding vs first invoice | OQ-8 ("connected at any time: confirm") | Yes |
| 3 | Invoice without Estimate; Job first or with Estimate | OQ-4 | Yes |
| 4 | Extra work: edit or new; Approved editable?; Estimate photos | OQ-2 | Yes. "Can an Approved Estimate still be changed?" is implicit only. §6.2 asserts "can't be edited" under the OQ-9 header tag. |
| 5 | What counts as profit; non-Job expenses; period | OQ-5 | Yes |
| 6 | Price; monthly or annual; Trial card | OQ-6, OQ-7 | Yes (see MED-2 on monthly) |
| 7 | Email-only vs SMS or shareable link; Provider notification | OQ-3, OQ-13 | Yes. OQ-13 is reassigned to the Team, which is justified by T 1:01:54 «дивіться самі, що технології дозволяють» ("see for yourselves what the technology allows"). |
| 8 | One tax rate vs per item | OQ-21 | Yes |
| 9 | Recurring Visits | OQ-10 | Yes |
| 10 | Invoice number, due date, notes | OQ-22 | Yes |
| 11 | Who blocks; admin panel vs manual support | OQ-11 | Yes |
| 12 | Data of lapsed users; documents older than 2 years | OQ-12 | Yes |
| 13 | Estimate expiry | OQ-9 | Yes (Tetiana withdrew this question unanswered at T 50:55) |

## Citations checked (detail)

H = held, P = partial, X = not supported or contradicted.

| # | PRD location | Cite | Verdict | Note |
|---|---|---|---|---|
| 1 | §0 Stakeholders | 59:56, 1:00:00 | H | Operations assistant, «можливо» ("possibly") |
| 2 | §0 Legal | 57:09 | H | |
| 3 | §1 99.9% cash or check | 16:35, 27:03, 48:16 | H | |
| 4 | §1 paperwork list | 1:14:48, 1:44:12 | H | |
| 5 | §1 cash or check recording | 57:49 | X | HIGH-1 |
| 6 | §1 Invoice Simple appeal | 0:04 | H | |
| 7 | §1 no profit calculation | 20:32 | H | |
| 8 | §1 Housecall too complex for one person | 0:04 | P | LOW-2 |
| 9 | §1 too big for the business | 1:19:13 | H | |
| 10 | §1 user around 60 | 1:21:49 | H | |
| 11 | §1 Market | 13:20 | H | |
| 12 | §1 separate business | 15:26 | H | |
| 13 | §1 1,500 paying users | 30:55, 34:44, 35:09 | H | |
| 14 | §2.1 regular customers | 1:19:13 | H | |
| 15 | §2.1 trades | 1:18:53, 1:19:13 | H | |
| 16 | §2.2 "couple of minutes" | 27:03 | P | LOW-2 |
| 17 | §2.2 Friday check | 36:35 | H | |
| 18 | §2.2 dog, gate code, wife | 1:10:10 | P | LOW-2 |
| 19 | §2.2 "as a bigger company" | 36:35 | P | LOW-2 |
| 20 | §2.3 no teams | 36:35 | H | |
| 21 | §2.3 deposits, multi-day | 48:16 | H | |
| 22 | §2.3 occasional invoicers | 1:19:13 | H | |
| 23 | §2.3 Customers have no account | 1:43:24 | H | |
| 24 | §2.4 no real providers | 1:10:10 | H | |
| 25 | UJ-2 date agreed outside app | 1:01:54 | H | |
| 26 | Glossary: one Provider | 36:35 | H | |
| 27 | Glossary: On-site contact "doesn't pay" | 1:10:10 | X | HIGH-2 |
| 28 | Glossary: several Addresses | 1:10:10 | H | |
| 29 | Glossary: gateway sends receipts | 58:21 | P | LOW-2 |
| 30 | Glossary: Payment fee paid by Provider | 1:09:19 | H | |
| 31 | Glossary: Trial 14 days | 35:17 | H | |
| 32 | FR-2, FR-3 phone required | 1:28:27, 1:44:12 | H | |
| 33 | FR-3 licence out of scope | 1:28:27 | H | |
| 34 | FR-3 default tax | 29:34, 43:06 | H | |
| 35 | FR-9 Read-only scope | 52:45 | H | |
| 36 | FR-11 no contact import | 49:25 | H | |
| 37 | FR-14 Job, Estimate, Invoice from card | 50:02, 50:29 | P | LOW-2 |
| 38 | FR-16 nothing preloaded | 42:33 | H | |
| 39 | FR-16 single Catalog | 41:04 | H | |
| 40 | FR-17 save item inline | 41:04 | H | |
| 41 | FR-20 manual statuses | 1:58:34 | H | |
| 42 | FR-21 auto Completed | 1:58:34 | H | «може» ("can"), LOW-6 |
| 43 | FR-22 time window | 1:02:40 | H | |
| 44 | FR-22 no calendar invites | 1:05:43 | H | |
| 45 | FR-23 compare Estimate and Invoice | 1:57:01 | H | |
| 46 | FR-26 scratch, copy, from card | 44:08, 47:21, 50:29 | H | |
| 47 | FR-28 email confirmed for Invoices only | 1:27:33 | H | Accurately caveated |
| 48 | FR-31 approve, reject with comment | 21:33, 1:35:20 | H | |
| 49 | FR-32 notify, then schedule | 1:01:54 | H | |
| 50 | FR-34 edit the Rejected Estimate | 1:33:00 | H | |
| 51 | FR-36 list, copy, delete Drafts | 44:08 | P | LOW-2 |
| 52 | FR-36 note: no proceeding without approval | 24:37 | H | |
| 53 | FR-39 Photos | 32:13, 1:39:53 | P | MED-4 |
| 54 | §4.7 fallback without link, cash | 44:08, 58:30, 1:27:33 | X | HIGH-1 |
| 55 | FR-41 email with link | 57:49, 1:27:33 | H | |
| 56 | FR-45 copy Invoice, delete Drafts | 44:08 | P | LOW-2 |
| 57 | FR-49 gateway receipt | 1:17:54 | H | |
| 58 | FR-51 no email or Payout needed | 48:16 | P | LOW-2 |
| 59 | FR-55 Payments log | 1:38:39 | H | |
| 60 | FR-55 no export of its own | 1:42:34 | X | MED-1 |
| 61 | §4.10 Profit visible only to Provider | 1:16:40 | H | |
| 62 | FR-57 Expenses with optional Visit | 1:16:52, 1:57:01 | H | |
| 63 | §4.11 basic calendar, Workiz | 1:02:40 | H | |
| 64 | FR-61 cards with status | 1:02:40, 1:58:34 | H | |
| 65 | FR-63 blocking | 32:13 | H | "with a reason" unsourced (LOW-2) |
| 66 | §4.12 T 55:43 for blocking | 55:43 | P | LOW-2 |
| 67 | NFR-1 mobile-first responsive | 39:18, 1:41:20 | H | |
| 68 | NFR-2 PWA optional | 1:41:20 | H | |
| 69 | NFR-5 English only | 1:26:50 | H | |
| 70 | NFR-16 no offline | 1:06:34 | H | |
| 71 | NFR-17 minimal steps | 1:21:49 | H | |
| 72 | NFR-18 team suggestion | 1:23:00 | H | Correctly attributed to the team |
| 73 | NFR-19 2 years | 51:40 | P | MED-3 (tagged) |
| 74 | BR-3 one plan, price | 1:36:34, 1:37:19, 1:52:32 | P | MED-2 |
| 75 | BR-4 $0 fee | 1:07:40 | H | |
| 76 | BR-5 fees paid by Provider | 1:08:25, 1:09:19 | H | |
| 77 | BR-6 ≤ $500, < 1 day | 24:37, 48:16 | H | |
| 78 | BR-8 no deposits | 48:16 | H | |
| 79 | BR-10 one option | 1:32:28 | H | |
| 80 | BR-11 no discounts | 1:33:00 | H | |
| 81 | BR-12 tax | 29:34, 43:06, 43:17 | H | |
| 82 | BR-14 at least 2 years | 51:40 | P | MED-3 (untagged) |
| 83 | BR-16 budget | 1:00:37 | H | LOW-4 |
| 84 | BR-17 no deadline, no holidays | 13:20 | H | |
| 85 | §6.2 Approved and Rejected named | 21:33, 1:32:28, 1:33:00 | H | |
| 86 | §6.2 Job statuses | 1:58:34 | H | |
| 87 | §7 not a portal | 1:05:43, 1:17:54, 1:43:24 | H | |
| 88 | §7 not accounting | 29:34, 43:17 | H | |
| 89 | §7 not verification | 32:13, 55:43 | H | |
| 90 | §7 not a payments business | 1:07:40, 1:36:34 | H | LOW-6 |
| 91 | §7 not offline or localised | 1:06:34, 1:26:50 | H | |
| 92 | §7 no exit export | 1:42:34 | H | |
| 93 | §8.2 templates | 47:21 | H | |
| 94 | §8.2 good / better / best | 1:31:18, 1:32:03 | H | |
| 95 | §8.2 e-signature | 21:33 | H | |
| 96 | §8.2 service reminders | 1:13:09 | H | |
| 97 | §8.2 review requests | 1:14:12 | H | |
| 98 | §8.2 voice | 1:24:30 | H | |
| 99 | §8.2 SMS | 1:27:33 | P | LOW-1 |
| 100 | §8.2 contact import | 49:25 | H | LOW-6 |
| 101 | §8.2 licence number | 1:28:27 | H | |
| 102 | §8.2 offline, localisation, teams | 1:06:34, 1:26:50, 36:35 | H | |
| 103 | OQ-15 receipts mentioned | 16:35 | H | «Розхідні матеріали це чеки» ("consumables mean receipts") |
| 104 | OQ-21 "tax included" | 29:34 | H | |
| 105 | Addendum: competitor lessons | 1:24:42 | H | |

*Seen in passing, outside this review's scope:* §8.1 has unedited draft text ("additional notes abot customer", "item\catalog").
