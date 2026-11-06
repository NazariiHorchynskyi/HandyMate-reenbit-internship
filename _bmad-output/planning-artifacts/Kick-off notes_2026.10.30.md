# Зустріч #1 — 2026.10.30

**Учасники:** Andriy Sova, Marta Martsinko, Roman Melnychuk, Alevtyna Korolova, Viktor Vetrov, Andriy Kravchenko, Diana Lukashchuk, Nazarii Horchynskyi, Tetiana Novik



Marta Martsinko
Let me introduce the team you will be working with. It's my colleague, Tanya, who is also QA and BA specialized. and our developers team Andrii, Roman and Nazari. Today we have 20 minutes and we have four goals. The first one walks through the backlog, the plan of what we built and agree on prioritize. The second one is week one, plans and results, and also shows a roadmap. And the last one, it's close a few open questions that affect how we build the core flow. Next slide, please. Okay, now let's move on to our product backlog. The first epic is account and company profile. So operators sign up with just e-mail address and password, then enter their business's name and phone numbers. Other details can be added later. The app has a simple interfaces with large, clearly labeled tabs. The second one is customers and my prices. Each customer has a profile with contact details, multiple addresses, and private notes. So operators can also save their own services and parts in my prices, even by creating an estimate. The third one is jobs. Each jobs brings together the customer, visit, estimate and invoice and expect. expenses, solo operators can update the job status manually and the home screen shows all open tabs. The next one is estimates approved from a link. So operators create an estimate from their list with taxes and total calculated automatically and send it by e-mail with one tap. Customer can open the link without creating an account and approve or reject the estimate. If they reject it, they leave a comment for solo operator, can make changes and resend it. The next one is invoices. Solo operators can easily turn an improved estimate into an invoice and before and after photos and send it to the customer with the payment link. They can record or reverse cash or check payments, mark jobs complete, compare estimates with invoice, and review every payment in the payment report. The next one is expenses and profits. Sova operators record job expenses such as materials and fuel, and the app calculated profit automatically. they can monitor their profits on a weekly and monthly basis. Also, the 7th of Epics visits and calendar. It is a simple calendar, allows solo prices to schedule their visits and notes. Also, online payments. The mobile friendly web app allows solo operators to send invoices with payment links and making it easy for customers to pay by the card. Also, the last but not least is our trial and subscriptions. User gets a free trial. followed by a single subscription plan. If they stop paying, they can still view the documents they have already created, but won't be able to create new ones. Does this order match for your priorities? Would you? Change anything?

Alevtyna Korolova
Yeah, I believe everything is captured correctly here.

Marta Martsinko
Okay, thank you. And that's all from my side. Now the development team will take it from here.

Roman Melnychuk
Thank you, Martha. If I may, I'll continue. Here is...

Alevtyna Korolova
Yeah, let me give you one advice here. I would suggest you to combine this section with the questions if you have any that blocks block your work. So while you're presenting first week, Plan, so you can ask questions if you want to clarify anything.

Roman Melnychuk
Okay. I will present you our plan for the first week and I'll ask you my blocking question. Okay. Here is our plan for the first week. Having estimated the scope, we propose the following approach. By our next meeting, we guarantee the core part, a test environment, in the agreed design, sign up, sign in, and the short onboarding. The rest, navigation and account settings, we will build on one item at the time as soon as the core part passes testing and works on the test environment. Here are our steps. First, an architecture session. We choose the tech stack, the hosting, and the e-mail service. Second step, the foundation and the test environment. Every change reaches the test environment automatically. Our over a secure HTTPS link with the grid colors and fonts and formatting of amounts, dates and times. We also plan the data for the whole product right away, so later stages won't need a rewrite. Third step, sign up. This includes the form with clear error messages, a secure password storage, the confirmation e-mail, and there confirm your e-mail banner. We also record the start of the trial period and the time zone. First step, sign in and sign out. You stay sign in for up to 30 days and come back. to the same screen. And each provider sees only their own data. Fifth, it's onboarding, one screen with two fields, then the job screen with a welcome. Step 6, it's testing. Our QAs check everything in parallel. as the work progresses. On the phone, on a computer, they check and we fix the defects. Seven step additional features if time allows. One by one, navigation, password reset, company profile, text and a time zone, changing the e-mail and the password. Each one is tested before it reaches the test environment. And finally, stabilization and a demo. On the last day of the sprint, we stop new changes, send the user link and the test scenarios, and hold the sprint review. I would like to ask... to ask about password requirements. Our team, we suggest, is a standard rule, at least 8 characters, capital letters and symbols are allowed, but not required, because lengths matters more than complexity and simple passwords are easier for our users to remember. Is it okay for you?

Andriy Sova
I would say that, yeah, I would say that for the password

Alevtyna Korolova
Andriy.

Andriy Sova
validation, first of all, we need to, okay, 8 sharp characters length is fine, capital and digit, and at least one capital letter and one digit should be required, definitely.

Roman Melnychuk
Okay.

Andriy Sova
Yes, and any special characters may be allowed but not required. So this is regarding the password security. Also, I have two other remarks to this week one

Roman Melnychuk
Mhm.

Andriy Sova
plan. First of all, please include the password reset into the guaranteed because it's a critical feature. in the scope of authorization and authentication. And since you will have already this mailing stuff, then it will be easy to build on top of it, because it's simply sending one other e-mail. This kind of additional functionality, but it's still, it's needed. And you can include it right after the first step.

Roman Melnychuk
OK.

Andriy Sova
And also sign in session, I think that the 30 day session is a too few session. Please reduce it to something like 3 days, maybe 5 days, because it's like one business week. So this should be enough. Because 30 day session, it's too big.

Viktor Vetrov
Like, you might even leave the 30 days lifetime for the refresh token, but the access token one. Should, like, leave.

Andriy Sova
Yeah.

Viktor Vetrov
for a few hours, but yeah, that's up to you to decide, but 30 days, it's too much.

Andriy Sova
Yeah, definitely. For the, yeah, we can live like for the refresh token, yeah, as Viktor said, we can live like longer prints, maybe days, but for the access token, it's minutes, hours at most. Yeah, we can say here like one to two hours at most, because we are talking here about some payment data, so we are kind of security data, so yeah, let's leave the access token for a few hours and the refresh token at most for one week.

Roman Melnychuk
Okay, thank you. We will do it. And Andrii will now show you what you will see at the end of next week. And also, we will make your suggestions. In our life.

Andriy Sova
Sure, thank you.

Andriy Kravchenko
So, thank you, Arman. If you'd mind, I'll walk through what results we plan to demonstrate next week. So, by the event of the sprint, you'll be able to go through the full path of a new provider on your own phone, from signing up and onboarding to signing out and back in. First, you'll be able to open the link on your phone and visit the site over a secure HTTPS connection. Next will be registration. You'll be able to create a new provider account, and with valid details, the account is created. You're signed in and confirmation that the e-mail arrives. Until you confirm it, you see a banner that asks you to do so, and if you want to send documents. Once you follow the link in an e-mail, the banner disappears. Then, onboarding, you'll be able to enter your business name and phone number. If you leave the phone number empty, you'll see the corresponding message. After you enter the business name and phone number, and press continue button. You land on job screen this welcome message.

Alevtyna Korolova
Do you plan to make onboarding as a mandatory step or skippable?

Andriy Kravchenko
Well, we were planning to make it mandatory, but we make sure we reviewed after this call.

Alevtyna Korolova
I would suggest to make it skippable.

Andriy Kravchenko
Bart.

Alevtyna Korolova
So the user is able to fill in all the business data in his profile later.

Andriy Kravchenko
Alright, I will note that. Thank you.

Alevtyna Korolova
Okay.

Andriy Kravchenko
Yes. We'll also deliver a send out and send in features. So if you try to send in this wrong password, it will get the message that e-mail and password don't match. And this correct password, your session is preserved. If you close the tab and open, you'll remain assigned in. And, as if time allows, we will also make the password recovery. A feature planned for next week is mandatory, but a few extra features that we also add, if you have time, is clear navigation is that you'll be able to see jobs and more tabs. Then the Company Profile, where you can upload logo and add a second phone number and preview your document header, and the last two is changing your e-mail and password. Proper verification. So that's the main results we are planning to show you next week, and you'll be able to try it on your phone.

Andriy Sova
I have two remarks here. So, first of all, we've been talking about the e-mail verification through the link, so make sure that this link is not infinity lift, so it it it have like this time to to approve something like 5 minutes or 10 minutes or or or an hour decide. Would think is the best, and also I see that you in talking about this error messages when the password is wrong or the phone numbers is not right, so... Please be really careful with that to not expose the system details. So for example, if user enters the wrong password or e-mail, your system should respond to something like the wrong password or e-mail. It should never say that the password is wrong or specifically e-mail is wrong.

Andriy Kravchenko
Gus.

Andriy Sova
Be really careful with that, to still display enough information for user for it to understand what steps it need to do to pass this issue, to solve this issue, but to not expose the system details.

Andriy Kravchenko
Alright, thank you, will note it.

Viktor Vetrov
You might even in the beginning think of some kind of business codes returned from your back end side into front end and just map into a specific on the messages that live on there on the front end. And also I have a question regarding

Andriy Sova
Yes, yes.

Viktor Vetrov
e-mail changing. Does it mean that your credentials needed to log into your account? will change as well.

Andriy Kravchenko
Home. Well, basically, yes, because... I think we need to specify that, clarify, but as much as I understand, right, because emails want the credentials and it's going to be changed.

Viktor Vetrov
Okay, yeah, I would suggest to move like e-mail change out of MVP, like, because it's not as frequently used as password change.

Andriy Sova
Yes, definitely.

Andriy Kravchenko
Alright, alright, not that.

Andriy Sova
Password change and password research should be definitely included in the MP, but in female change, it's a really rare option.

Andriy Kravchenko
All right, thank you. Um... So I can ask also one clarifying question. So our application should be developed as focus on elderly users. And the question is, should we follow VCG standard? So in short, this standard that to set flexibility requirements so that people with impairments can use these applications because it's pros and cons.

Alevtyna Korolova
We've discussed accessibility requirements on the qualification call and we, what we opted for, Diana, the only be big for phones and

Diana Lukashchuk
Beep. With the size, the size of the text, and that's it.

Alevtyna Korolova
Yeah, the size of the text can be enlarged. But elderly people is not the only our users. So we discussed that this is a wide range. They could be from 30 to 60 or even 70, but elderly people is not a majority.

Andriy Kravchenko
Current.

Alevtyna Korolova
And only bigger text size, so we discussed.

Andriy Kravchenko
All right, thank you. So, yes, I will pass the floor to Nazar, so he will review the roadmap. Thank you.

Nazarii Horchynskyi
Thank you Andrii. Well, let me share our approximate roadmap, which outlines our workflow for the upcoming period. Well, the roadmap is divided into two main milestones. The first milestone marks when the product is ready. for our pilot users, which we estimate will take from 8 to 10 weeks. And the second milestone is about the full MVP launch. And here we think that it will require additional two or three weeks. So the basic. implementation of the full MVP will take around 12 weeks. And now let me go through the steps one by one. Also, please note that these steps follow the same order and the epics mentioned

Alevtyna Korolova
Mmh.

Nazarii Horchynskyi
previously. And so let's start from the first one, foundation and sign in. My previous colleagues already told you in details what we plan to do during the first hour week. The next week, the next step we plan as account settings. We may combine it with also customers. And my prices features, it depends of how successful we will introduce our features in the first week, because as we previously mentioned, we obligatory will do some authentication features, but we also We'll try to add external opportunities connected to onboarding or settings or other things that we. We'll discuss and apply during your. during your responses and suggestions. And what's about the four steps? It's about jobs. We think it will take implementing this feature will take around one week. And about next step estimations. We think that this one is the most biggest, or one of the most biggest, because it requires us to work with different services, different... Components of our system, we have to check a lot of. Our blocks like accountants, creation of estimates, e-mail services, and so on. So, this part will require, like, as I said, two or three weeks. And after that, we will start doing invoices. That also very crucial one. It will take also around 2 weeks. It also requires a lot of testing because, of course, payment invoices is one of the most important parts of the whole application. And the end of the whole first milestone is expenses, profit, and calendar. We think we will... Complete these features during one week, we can like parallel these features by our developer team, and after that, the first milestone will be finished, so the product will be ready for our part. Pilot users, and after that, we can start the next milestone. The first step will be online card payments. We will introduce payment service, test it. Do something, some. additional verification and other requirement techniques. And at the end, we will introduce a subscription system. We think that subscription will take also around one week. And after subscription, the milestones 2 will cover it and the whole MVP is, it will be also ready for launch. And after all the steps, we can continue our job, our communication to add additional features. By our... agreement. So something like that. And if it suits you, we will move on to our questions and further discussion.

Alevtyna Korolova
Yeah. Yeah, it's okay. Do you still have questions?

Viktor Vetrov
One, sorry, one question from me, like, why did you decide to do jobs before estimates?

Nazarii Horchynskyi
Well, actually, jobs is a module or component that will in future use estimates and invoices. But for implementing jobs, we actually don't need For the very beginning, the implementation of estimates or invoices, we can. maybe change the order. It's also valuable, but firstly, the flow of usage, the full application, is that the user starts from the job tab. So it makes sense to implemented firstly and after the job. step is done, our user may start the estimate and other things. So for me, it's logically to.

Viktor Vetrov
Okay, okay, yeah, yeah, I get it. Like job will be just an container that will group everything together, okay?

Nazarii Horchynskyi
Right, right.

Alevtyna Korolova
One short question, because we are running out of time. Now, among those questions you want to ask, are questions that block your work for the next week or no?

Tetiana Novik
No, it will, they are related to the next step. So if we are out of the time, we can prepare you the file and send a new e-mail so you can answer and send it by mail. It's okay for us.

Alevtyna Korolova
Yeah, yeah, yeah, for the next meeting, it's not mandatory that all of you are talking. So you can, the main goal of such calls is to clarify what you need to unblock your work.

Tetiana Novik
Okay, thank you.

Andriy Sova
I will provide an answer for tech for tech questions. I see that we already covered the second and the third one, so for the first one I will provide the answer in the chat. If, if, if it's used to everyone.

Tetiana Novik
It's OK.

Nazarii Horchynskyi
Sure, thank you.

Roman Melnychuk
Yes, thank you.

Andriy Kravchenko
Thank you.

Alevtyna Korolova
Yeah, yeah, thank you.

Andriy Sova
Thank you. Have a great week.

Marta Martsinko
Hi.

Andriy Sova
Bye bye.

Roman Melnychuk
Thank you. Thank you for the meeting. Goodbye.

Diana Lukashchuk
You guys mine?

Andriy Kravchenko
Yes, includes meeting, bye.

Nazarii Horchynskyi
Thank you. Have a nice week. Bye.