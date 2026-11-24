# Meeting with client: MVP

- **Recording:** Meeting with client-20261120_173314-Meeting Recording
- **Date:** 20 листопада 2026 р., 03:33пп
- **Duration:** 25 хв 18 с

> Marta Martsinko транскрибування розпочато

---

**Tetiana Novik** · 0:03

the same view on the project and its functionality and features. So first of all, we would like to start from the first part of the application. It's account and company profile.

This part is already built, so the provider sign up with an e-mail and the password and confirms the e-mail by a link.

He stayed signed in for seven days and the forgotten password can be reset mail.

Here we have one question to our developer team because of the sign out only on this device if we can manage it and to do on the other device also.

**Roman Melnychuk** · 0:51

Yes, we can. It's not a big task. At the moment, after a password changes or reset, all other devices are signed out too, but within an hour.

**Tetiana Novik** · 0:55

And.

**Roman Melnychuk** · 1:09

Not immediately, but we can make it immediately. It's not a big task.

**Andriy Kravchenko** · 1:17

I can also add that send out itself, like when a user goes to the settings page and does send out, it's maybe not to do the, it's maybe it's been meant to do from all the devices, just from the current, because common practice is just to send out from the current device.

**Tetiana Novik** · 1:18

Okay.

**Andriy Kravchenko** · 1:40

As basically all the popular services do like Google and Microsoft, so I would actually recommend to do send out from the current device only if you are doing it from the settings page.

**Tetiana Novik** · 1:57

OK, thank you.

So the next one is onboarding. It is just one screen with business name and phone, and it can be skipped and filled in on the later stage. Next one is a company profile, where the provider can add phones, addresses, and logo and see a preview of what customer will see on the header of his future documents.

The tax rate is set once and pre-filled in every new document. At the bottom, there is a simple navigation which we have. It is home, jobs, customers, and more with a top add job button in the middle that will work at the screen.

Next one is customers and my items.

Customers is already also built. Each customer has a name and e-mail, up to three phones and addresses, as inside contact and private notes. The application warns if a phone already belongs to another customer, and customer without documents can

Can be deleted, otherwise they are archived or can be restored later.

Regarding my items.

The provider own price list. Each item has a name, a price and service on material mark and the text settings. Provider picks them from the list or add a new one and it is saved for the next time. Changing a price never changed the documents that already were

Mate.

Also, we decided to add the home screen home page, and this screen will show the various visits plans for the next three days. And also we would like to add the information about paid invoices for the last months, if it is okay from the side of.

our development team and if they will have enough time to implement this in life.

The next one is Jobs.

The provider creates a job with the Add Job button. A job has a short description of the work and a customer chosen from the list or added as a new one. The address is filled in from the customer menu address. A job can have several visits.

each with date, a time, and a purpose. Each job has one estimate and one invoice. The provider add expenses by hand, and the application will calculate the profit automatically. Jobs are shown in three tabs, active, completed, and cancelled, grouped by visit and date, and with the nearest

First, at the top.

A separate screen showing all estimates and invoices. The job can be edited at any time in deleted, but nothing, only the drafts.

Um...

Everything.

**Diana Lukashchuk** · 5:24

Might I ask you, sorry, active completed and cancelled jobs, just like tags or tabs on the screen.

**Tetiana Novik** · 5:37

That's.

**Diana Lukashchuk** · 5:38

Caps.

So free.

**Tetiana Novik** · 5:40

Uh, tabs, tabs.

**Diana Lukashchuk** · 5:42

Taps, OK. Thank you.

**Tetiana Novik** · 5:43

I'm sorry.

A job can be edited at any time and deleted and every new job start is in active moves and completed when the work is paid. So the cancelled if the provider cancel it. So.

Um...

I think the next part will be presented by Marta. Marta, you can continue.

**Marta Martsinko** · 6:12

Yeah, thank you, Tanya. Next, it's estimate. Everything starts inside the job. The provider opens the job and create an estimate. The customer's name, address, and phone come from the job automatically, so nothing typed twice. Then they add the lines.

**Tetiana Novik** · 6:16

It's true.

**Marta Martsinko** · 6:32

They can pick an item from my items or type a new name and price and save to my item. It's taken by default, so the price list builds itself while they work and estimate can have up to 20 lines. The tax rate comes from the settings and

can be changed for this estimate. Subtotal tax and total are calculated automatically. To keep it simple, an estimate has one price option. There is no discount, no deposit in the MVP, and also no faulters.

**Tetiana Novik** · 7:02

Yeah.

**Marta Martsinko** · 7:13

Also, when the estimate is ready, the provider tabs reviews and generate a link and copy it, they send it the why they already link they send this to customer in any way like.

WhatsApp, Messenger, or even e-mail. The customer open link with no account, no sign and nothing to install. They see two choices, approve or reject with a comment. For example, please, please remove the second item. And after the first step, we ask.

them to confirm so nobody approves by accident, we record the date and time of the answer. If the customer rejects, the provider edits the estimate and shares a new link, and the customer answers again. Our proposal is that this link works

for seven days. Status of estimates, it's draft approved, not approved and cancelled. If the whole job is cancelled, only a draft estimate can be deleted. Next part is invoice. Once the customer approves, the app create a draft invoice automatically with the same lines.

The provider doesn't type anything. Work week job when everybody needs an estimate, the provider can create an invoice directly in the job and skip the estimate. The invoice works like the estimate, item from an item, up to 20 lines, etc.

One job has one estimate and one invoice. It is shared the same way, generate a link, copy it, send it. The status are draft, paid and cancelled. If the job is cancelled, once an invoice is paid, it's locked and can be edited.

**Tetiana Novik** · 9:06

I.

**Marta Martsinko** · 9:17

or canceled.

Also, next part is about getting paid by card, but we need to...

Advice for you, because we have some doubt: Is it OK to implement this now? I mean, private separation.

Do you have some thought about that?

**Alevtyna Korolova** · 9:51

Andrew, I would ask you to help out here because the implementation with the payment provider is quite a big scope of work. So how do you see it? It's rather related to.NET track.

Do we need to fit it into Camp Scope? Let's see.

**Andriy Sova** · 10:22

It depends on what, honestly, the implementation of the payment, it's mostly about dealing with the payment provider requirements, so I wouldn't say that this is really required in the.net camp.

Uh, something like that, so if we, if it, if it doesn't fit the MVP, uh, or if or you're scared or you're afraid that it will extend the MVP, then I think we can can leave it.

**Alevtyna Korolova** · 10:43

Mhm.

Yeah, okay, thank you. Well, yeah, if you had have time, you believe just may.

I get acquainted with the requirements. I don't know to read the documentation just to understand how it works and how it can be implemented in the future.

Did we answer your questions?

**Marta Martsinko** · 11:15

Yeah, yeah, thank you.

**Alevtyna Korolova** · 11:16

Mhm.

**Marta Martsinko** · 11:18

Ohh.

**Alevtyna Korolova** · 11:19

So that means that we will postpone everything related to the payment, subscription, and implementing the limitations.

**Marta Martsinko** · 11:30

Yeah.

**Alevtyna Korolova** · 11:31

Okay.

Yeah, it may continue.

**Marta Martsinko** · 11:33

Okay, next part is expenses and profit. On any job, the provider adds expenses, each with a title and amount. A job can have up to 20 expenses. The app calculated the profit automatically, the invoice amount before tax, minus the expenses.

Profit is visible only to provider. It never appears on anything the customer sees. We kept this simple on purpose, no expenses categories, and no receipt photos, no expenses outside the job, and no profit forecast. Next.

Part its notification. We have two options by e-mail and in-app notification. Provider gets this notification that estimate approved or reject and invoice.

Pay, but we also have some advice about that would be better to.

Choose e-mail notification or in-app or even both.

**Alevtyna Korolova** · 12:55

Did you analyze it from the development perspective?

This is the question we want to. Guys, so what do you think? And yeah, what's your opinion about the entire scope described right now? How do you feel? Do you manage to meet the...

expected deadlines, what option for the notifications.

can be implemented or both or what would you suggest?

**Nazarii Horchynskyi** · 13:37

Actually, we already have the infrastructure for e-mail notifications, so this part will not be difficult for us. So it will be implemented with around 100%. And what's about in-app applications? We

**Alevtyna Korolova** · 13:46

Yeah.

**Nazarii Horchynskyi** · 13:56

For now, don't have some infrastructure for that, but...

**Alevtyna Korolova** · 14:01

Mhm.

**Nazarii Horchynskyi** · 14:04

But I think that we can implement it, actually, and it will be.

Not so big problem, because notifications are also take parts in other parts of our program. So, when we start implementing the general notifications inside our application, then we will see...

if we can add such logic, such notifications to provider after the estimates approved or rejected. But for now, it's a little bit difficult to say.

It would be more clear for us when we implement the basic application notification system. I guess it will be very soon, so in maybe two or three weeks we can give you.

precise feedback about this question.

**Alevtyna Korolova** · 15:22

Okay, first of all, yeah, yeah.

**Andriy Sova** · 15:25

I'm sorry, but yeah, but my personal recommendation is to implement this e-mail notifications for sure, because this is really useful to know how to deal with that. It's the common case when a client requests some kind of e-mail notifications. Almost each app have them, at least for...

As you said, for the password resetting or something, so you, so you, so you already have that, so you just need to basically extend it a bit, so I would definitely recommend to have it.

**Nazarii Horchynskyi** · 15:58

Yeah, we will implement it.

**Alevtyna Korolova** · 16:02

Yeah.

Yeah, I don't have preferences regarding the...

Why, how the user will be noted part, so?

Ohh.

**Marta Martsinko** · 16:23

Okay, do you have any question about all of our scope? Because it's all next part will be about what is out of our MLP.

**Alevtyna Korolova** · 16:38

Again, yeah, my question to the development team, or...

What was described right now? How do you feel? Is it possible to implement?

**Tetiana Novik** · 16:48

Yeah.

**Alevtyna Korolova** · 16:54

by the expected deadline.

**Nazarii Horchynskyi** · 17:00

We strongly believe that it's possible for us.

So, I really hope that all covered features will be implemented in time, I guess.

**Alevtyna Korolova** · 17:11

Mhm.

**Nazarii Horchynskyi** · 17:18

There are no such a lot difficult parts. We tried to move some unnecessary things out of the scope. So the proposed MVP, how it looks nice now, it's, I guess it's possible to implement.

**Alevtyna Korolova** · 17:33

Okay.

Okay.

**Marta Martsinko** · 17:42

Okay, thank you. And next part about out of our scope.

Daniel, can you scroll?

Yeah, yeah, we talk about subscription and paying for the app that we postpone this to release too. Also, it's tied to read-only mode after the trial. Also, we propose to postpone admin tool.

Find blocks and unlock providers, because it's our it's not our priority now, and also our funds disputes and duplicate payments shown in the app, because...

It's also not relevant now. We discussed about month's calendar that it's a little bit difficult infrastructure and calendar also will be released in next stage. Last week we got

recommendation to make a dark theme, but we think it will be cool if we will have time for this and we can implement, but it's not, it also not priority. For now, it also about

customer history and changing the account e-mail because it's rarely used in real life.

OK, it's not it's all from my side, maybe.

You have some questions about this?

**Andriy Sova** · 19:32

No, no questions. I agree on on the features that you moved out of the scope.

**Marta Martsinko** · 19:38

Okay.

**Andriy Sova** · 19:39

But regarding the month's calendar, could someone explain to me why it's quite hard to implement it?

I mean, like, if it is taking the time or it requires the changing of the UI infrastructure, so what's the reason for you moved into the out of this code?

**Tetiana Novik** · 20:03

Because we decided that we want to leave just the features, their main parts which are necessary just for MPV. And right now we think that it's quite big and we are not sure that, yes, our guys are telling that it, that they will cover all this scope.

But we are we would like to be like on the safe side and right now we have implemented that we had when we can add this to the job. So in job we added the visit time. So all the functionality will be with the with the provider. So he will we will not have just like a separate menu in navigation like a calendar.

just to see all these visits with the...

usual screen like we have in our phones. But the functionality of this will be present in this MPV because all the job will have for the visit and also our provider can add even several visits. And on the main screen, we will have like information for the next three days, all the visits he will have. So

When he opened the application, the first thing he will see will be the information about the next visits. I think like that.

**Andriy Sova** · 21:24

Yeah, okay, then that then is clear. Okay, then I, I, okay, then I agree with with these features moved out of the MVP scope, so, but my, but could you please like rank all these features that you decide to move out of the scope by the priority in case of the development team finish earlier and they have time to?

**Tetiana Novik** · 21:42

Thanks.

**Andriy Sova** · 21:47

start working on something of that. So yeah, you may decide in the team what's the priorities. I would say from my perspective, the priority, if you have a time out of the scope, the priority is payment, are payments. So, but you may decide differently. Maybe Lieutenant Jana, maybe you have some thoughts here.

**Tetiana Novik** · 21:47

Okay.

**Alevtyna Korolova** · 22:08

Yeah, for me, it's better to at least investigate how it will work and what would be and operate the potential user flow. So, yeah, I totally agree. So, if the team would have time at least to look at...

The integration part with the with the parents.

**Andriy Sova** · 22:35

Great.

Okay, nothing more from my side. Thank you.

**Alevtyna Korolova** · 22:46

You mentioned, girls, that you were blocked for the next week, so if you have something urgent to clarify, it will be quickly so we can clarify it.

Or you, you, you will share.

**Tetiana Novik** · 23:04

I think that for the Monday we are not blocked because right now our guys is busy with the item block. So and if all this presentation is approved for Monday, on Monday we will share with you the next two blocks for approval. We will share the file with you and you can check like in more details and to add something if you have.

So in general, if it's approved right now, on Monday, you will get the information, detailed features for jobs and for estimates.

**Alevtyna Korolova** · 23:41

Okay, so the plan for the next week is to start what jobs?

**Tetiana Novik** · 23:48

And jobs, yeah. I think that Monday will be the last day for the items and from Tuesday, guys will start jobs and after estimates.

**Alevtyna Korolova** · 23:49

Goods.

Okay, I believe you, the one with team who didn't set up weekly sprint planning, right?

**Tetiana Novik** · 24:09

No, no, no.

**Alevtyna Korolova** · 24:12

Yeah, if you don't have it yet, please stop the weekly sprint planning call and admit to it. I will play a role as for the manager.

**Tetiana Novik** · 24:24

Okay.

We will do it on Monday, okay?

**Alevtyna Korolova** · 24:31

Okay.

Cool, any comments, questions?

**Diana Lukashchuk** · 24:45

No, no, from my side, no.

**Alevtyna Korolova** · 24:56

Yeah, well, okay, then, then see you on Monday.

**Andriy Sova** · 25:03

Thank you, everyone. Have a great weekend.

**Marta Martsinko** · 25:04

Thank you.

**Diana Lukashchuk** · 25:05

Thank you guys. See you. Bye. Bye.

**Roman Melnychuk** · 25:06

Thank you, you too. Thank you. Goodbye.

**Andriy Kravchenko** · 25:07

Thank you. Bye.

**Alevtyna Korolova** · 25:07

Yeah.

**Andriy Kravchenko** · 25:09

Thank you, bye.

**Nazarii Horchynskyi** · 25:10

Bye.

---

> Marta Martsinko транскрибування зупинено
