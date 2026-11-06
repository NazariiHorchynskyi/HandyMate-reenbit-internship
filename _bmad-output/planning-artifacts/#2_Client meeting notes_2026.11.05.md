# Client Meeting #2 — 2026.11.05 (transcript)

**Speakers:** Nazarii Horchynskyi, Andriy Sova, Roman Melnychuk, Andriy Kravchenko, Tetiana Novik, Diana Lukashchuk, Alevtyna Korolova, Marta Martsinko

**[00:00:03] Nazarii Horchynskyi:** our to cover what we have accomplished over the past few days, discuss our plans for the remaining days of this week and the upcoming week two. And also, we'll review the UI specification. Talked about navigation and settings and so on. So let's move and I will told you what's have been done for this couple of days. Here a brief overview of what we accomplished so far, so. We selected the architecture for the backend project. After considering several different options, we decided to go with monolithic clean architecture. We also defined the initial technology stack and started working on the project. First, we set up the development environment with all the necessary tools for efficient development. As part of this process, we decided to introduce containerization to simplify service deployment and management. Next, we created the first test mechanism for communication between the client and server. And database, we also prepared the deployment environment on Azure, where new versions of the application will be published in the future. Our decision... And discussion of the pricing plan. And, and... Eventually, we decided to use three tiers whenever it's possible and choose container-based resources for deploying the main application components, since we're already working with containers internally. We also encountered our first challenge here. Initially, we decided to use PostgreSQL as our primal. primarily relational database. But however, after reviewing and elating the available deployment options, we decided to switch to Microsoft SQL Server. At this stage, the change didn't require any significant code modification, so the integration was cheap. Also, on the back end, we almost fully implemented user authentication and authorization by using DBT access and refresh tokens. We also implemented an e-mail delivery service in the development environment. And last but not least, the front end already includes a completed registration screen. with client-side validation of user input, although it's not yet connected to the backend. So do you have any questions about this?

**[00:03:13] Andriy Sova:** I have a question: How do you decide to build your with GVT? Is it a simple access token which asks the user to enter its credentials each time once the access token is expired, or its access tokens with the refresh tokens?

**[00:03:31] Nazarii Horchynskyi:** It's access token with refresh tokens. If you need more details, Roman can explain it because he actually implemented this part.

**[00:03:43] Andriy Sova:** Yeah, I would like to ask which lifespan you decided to use for the access and refresh tokens?

**[00:03:54] Roman Melnychuk:** Ohh. An access token is for one hour, and the refresh token is for seven days, which renews which renews without the users noticing.

**[00:04:13] Andriy Sova:** Okay, once the access token is expired and you're going to refresh it, is the refresh token refreshed as well or only the access token?

**[00:04:28] Roman Melnychuk:** Oh. Uh, refresh document also also refreshes.

**[00:04:35] Andriy Sova:** Okay, that's fine. Do you have some kind of mechanism that prevents of using the old refresh tokens? So do you have some revoking mechanism?

**[00:04:48] Roman Melnychuk:** Ohh. Sorry, I can't answer this right now. I'll write to you in the in the a bit later.

**[00:05:00] Andriy Sova:** Yeah, sure, no problem. Okay, yeah, so yeah, keep in mind this is a really crucial part, because if you, if you're not counting the older refresh tokens and, for example, someone refreshed the token and you have you replaced the refresh token for for you. User already, but someone may stole the older refresh token; that's still valid, it still didn't exceed this seven days window, so they can use that refresh token to get the new access token, so you need to. Keep tracking of all of all the refresh tokens. Usually it's a table where you're storing it down, something like that.

**[00:05:48] Roman Melnychuk:** Okay, thank you. I'll think about it.

**[00:05:56] Nazarii Horchynskyi:** So, if that's all, then Andriy will continue and tell you about our future plans.

**[00:06:04] Andriy Kravchenko:** Thank you, Nazarii. So, yes, I'm going to walk through what we are planning to finish for this week and to focus on the next one. So, by the end of this week, we plan to finish sign-in flow. For now, the server side session handling and basic form components are already done. So what remains is the sending form itself and validation on the client side. We are also adding a say note so users can go out of their accounts and password reset for users that forgot their password and when they try to sign in. Also, we'll add e-mail confirmation so users can verify their e-mail address. And finally, we'll deploy everything that's ready on Azure and you'll be able to try it yourself. Next slide, please.

**[00:07:06] Andriy Sova:** Ohh, just one second. Could you please come back to the previous slide? So, am I quite gutted that you're planning to finish all these points till the end of this week?

**[00:07:17] Andriy Kravchenko:** Most of these points already started to, yeah, they already partly finished, and they already based on the functionality that's already implemented, so it's actually will make less time to to make it look right now.

**[00:07:37] Andriy Sova:** Okay, yeah, it is good, good.

**[00:07:41] Andriy Kravchenko:** So, for next week, first will be to build the app shell and navigation, and on the fonts there will be a top bar

**[00:07:49] Tetiana Novik:** Yeah.

**[00:07:52] Andriy Kravchenko:** at the bottom of the screen. Second will.. . Be the company profile, so you should be able to enter the business name or one or more phone numbers and address and local. Next will be a text and time zone settings. So users will be able to set the text name rate and to choose the time zone from the available US time zones. And the first users will be able to change their pass from their account settings. And, to the last, we will finish the session work. So, if the user will be inactive for seven days, the app will ask them to send in again with a clear message on the banner. We will also make sure that each user data is fully isolated, so no one can see other user records. So, that's the plan for now, and happy to answer any questions.

**[00:09:10] Roman Melnychuk:** Thank you Andriy. Now I will show the I will show how the navigation works. Here are two styles for the screens. Option A is wet. Items are rows divided by lines. Option B uses cards. Each item is in its own box. The same 2 styles are shown on the next slides. On the phone, there are four tabs at the bottom, jobs, which is the home screen, calendar, customers, and more. Jobs and more come first. customers and calendar appear when those features are ready. The header shows the screen title, a back arrow on inner screens, and indications bell. There is no hamburger menu. Could I ask a question before we move on? Which style do you prefer for the whole app? A, flat or B, cards?

**[00:10:25] Diana Lukashchuk:** He eats more beer, maybe Andriy, what do you think?

**[00:10:30] Andriy Sova:** I would say that we need to combine A&amp; B and show these items as from B, but the bottom menu show as from A. I don't know. What do you think, guys?

**[00:10:41] Diana Lukashchuk:** Yeah, maybe. And one more reminder. Yeah, Alevtyna, please. Sorry, sorry.

**[00:10:47] Alevtyna Korolova:** Yeah, okay. I would prefer A as more clean, but yeah,

**[00:10:50] Andriy Sova:** Huh.

**[00:10:52] Alevtyna Korolova:** I'm fine with B as well.

**[00:10:56] Diana Lukashchuk:** Just one small, maybe a suggestion or remark or let it be common. If The jobs item is your kind of home screen. It is good to provide the same name, like home screen is the home screen, but you would like to reflect some general info or something like this, or even the list of jobs. Whatever you want, uh, because... due to the kind of user experience, the user could be potentially confused because, okay, currently I am on the jobs page and where is my home screen or something like this. So like kind of potential improvement, yeah.

**[00:11:46] Alevtyna Korolova:** And others, Joe.

**[00:11:50] Diana Lukashchuk:** Please.

**[00:11:50] Alevtyna Korolova:** This list of jobs is for today. It's today's schedule.

**[00:12:00] Tetiana Novik:** No.

**[00:12:00] Roman Melnychuk:** No, it's our plan for the next week.

**[00:12:05] Diana Lukashchuk:** Well, yes, so that's why I like one more point why should rename this point jobs to home and decide what you will reflect on the home screen, perhaps current jobs or something like

**[00:12:15] Alevtyna Korolova:** Who?

**[00:12:18] Diana Lukashchuk:** this and add an extra job item for the more menu or at the bottom bar. Something like this.

**[00:12:28] Roman Melnychuk:** Ohh.

**[00:12:28] Alevtyna Korolova:** Ahh.

**[00:12:28] Andriy Sova:** Nazarii.

**[00:12:30] Nazarii Horchynskyi:** Yeah, I want to do some clarification here that the content of the Screen, like, as we now see at job tab, it's like just a template because here we looks on navigation tab more than at the content of jobs and so on. We will cover how this tab will look like. in our next meetings, but for now, we suggest, like, advise you to pay attention to the navigation bar, because that's our main point.

**[00:13:08] Alevtyna Korolova:** Oh, okay.

**[00:13:10] Andriy Sova:** Okay.

**[00:13:13] Nazarii Horchynskyi:** Thank you.

**[00:13:13] Roman Melnychuk:** Thank you, Nazarii. Next slide, please.

**[00:13:18] Andriy Sova:** The navigation tool looks fine from my perspective at least.

**[00:13:23] Roman Melnychuk:** Thank you, thank you.

**[00:13:23] Alevtyna Korolova:** Yeah, which one is you you preferred first from A or from B? Andrew.

**[00:13:31] Andriy Sova:** I would say is the navigation is from. A more preferred, but it's not crucial for me, so you may decide.

**[00:13:41] Diana Lukashchuk:** Just one small comment regarding the navigation. If I understood correctly, it's like, could you please move back to the previous screen? Yes, because for example, why I am more for option B, because it consists some kind of frames and it is more clear for user that these

**[00:14:02] Andriy Sova:** Yeah.

**[00:14:06] Diana Lukashchuk:** items are clickable. Because if I see... Only. To the. So, clear for user, are these items interruptible or not? So, I think... In this way.

**[00:14:24] Andriy Sova:** Yeah, yeah, right. It makes sense. Yeah, then definitely be, yeah.

**[00:14:29] Roman Melnychuk:** Thank you for the advices. OK, let's move on. The screen more holds the settings, Company profile, text and time zones, and account. New roles are added as new features. are released. Back always returns to the previous screen without losing what the user typed forms as a sheet from the bottom of the screen. And every screen has the same states. Here is the job screen and an example. Empty with a hint to start, with an estimate loading, with gray placeholders, an error with try again, and and with jobs. Do you have some questions?

**[00:15:36] Diana Lukashchuk:** Just some might be a silly comment. Do not forget to add an empty state for all tabs open, completed, and canceled because it's like general mistake to skip the empty state for other tabs and provided it only for the first one. So, and if you if you decided to choose option B for the navigation screen, so please do not forget about the system consistency and provide the same templates layouts all over. The app, this is it, just like silicon to that, that's it.

**[00:16:21] Roman Melnychuk:** Okay, thank you very much. And one more question from me. There are no notifications yet. Should we show the bell already or add it a bit later?

**[00:16:36] Diana Lukashchuk:** You can disable it to show that potentially to be added or remove so that the user won't be confused what for this bell is reflected right now.

**[00:16:51] Roman Melnychuk:** Mhm.

**[00:16:52] Andriy Sova:** Yeah, yeah, you can have some kind of placeholder once the user trying to click on that bell icon. You can say something, it's still in development or something like that, like leave the placeholder there.

**[00:17:03] Alevtyna Korolova:** And then? Coming soon.

**[00:17:05] Roman Melnychuk:** Okay.

**[00:17:06] Andriy Sova:** Coming soon, yeah, yeah, right.

**[00:17:07] Nazarii Horchynskyi:** Yehor. One more notice here that now here is navigation slide, but we will take more screen for the next week and actually here and examples of designs that we can take. Here's is wallet to choose between the content of two options. So what would you prefer, the content of option A or for option B for more tab?

**[00:17:45] Diana Lukashchuk:** This might be like, do not forget about consistency. So if we decided to show that every clickable item in the app has some kind of frame, so please provide it like through the whole app. It will. It is, first of all, a good practice and your user won't be confused if something went wrong or not, you know. So yes, if you add a frame. On each screen for clickable items, so add it through the whole app, and that's it, and just one once again, one small UI comment. Don't forget, you have like new estimate button, right? Yeah. New estimate button when the small layouts, please don't forget about.

**[00:18:38] Roman Melnychuk:** Yes.

**[00:18:44] Diana Lukashchuk:** active states, like when the user clicks this button, should this button change its color or have some kind of hover or something like this. So yeah. It is also like a good practice.

**[00:19:01] Andriy Sova:** Just one small.

**[00:19:02] Nazarii Horchynskyi:** K. Thank you.

**[00:19:04] Andriy Sova:** Need from my side, just my advice for the future, since you're working with a phone screen, you're really limited with the screen space, so you should, while designing the UX, you should pay attention for user not forget or not miss where it is now. So you need like highlight where user is or no. So for example, like you have here jobs, you highlight the jobs and that means that the user on the jobs page and you highlight open. That means the user on open jobs, so please pay attention to this, don't forget about it.

**[00:19:44] Roman Melnychuk:** OK, please.

**[00:19:44] Nazarii Horchynskyi:** Hey, thank you for it. Vices.

**[00:19:48] Roman Melnychuk:** Thank you very much.

**[00:19:52] Tetiana Novik:** Yeah, the next session we would like to discuss in detail is company profile. You also can see the preliminary layout of the screen you will have on the phone. It also has two options before discussed. And you can see how it will appear on the header of the documents. Also, we would like to set some rules for each field. So for the business name, it should be up to 3 characters, Latin letters, digits, spaces between words and symbols on the screen. For the phone number, it should be 10 digits only without country code. Address and logo aren't the mandatory fields, so it's so they are optional. For the address, it should be up to 100 characters, Latin letters, digits, spaces between words and symbols on the screen. For the logo, it should be GPG or PNG format up to 5 megabytes and other formats are not accepted. and how it works. If we are talking about how it will display it, so the providers set up these fields once and they are automatically shown on the top of all estimates and invoices. Until then, the provider can still create documents, but the header will be empty. If we are talking about the business name, so the provider can enter either their company name or their own name, and this field is mandatory, so otherwise the system displays a business name. If we're talking about the phone number, so one or two phone numbers can be added, at least one phone number is mandatory, otherwise the system displays at at least one phone number. If we are talking about any changes in these fields, they will apply only to unsent and new documents because profile details are taken at the moment the document is sent. So documents sent before they keep the same original details. And after you will have the same message and preview show how the profile will look at the top of the documents. And we have a question if should we add the e-mail field and if yes, should it be automatically pre-filled with the e-mail? All of the provider used during registration were should leave it empty so the provider can fill it. Oksana.

**[00:22:38] Andriy Sova:** So.

**[00:22:38] Alevtyna Korolova:** I would say yes, that e-mail field should be present like another channel for communication in addition to the phone number. I think it may not be mandatory, so as optional as address. Andrew, yeah, you want to add something?

**[00:23:04] Andriy Sova:** Yeah, definitely agree here. We need to have this e-mail address field here. But I have other remarks regarding the UI. I see you are displaying the fields that are optional with this bracket sign optional. You may like to not latter the UI with all this with all this chart charts. You may remove this optional signs and add instead the asterisk to the required fields. like business name, asterisks, and phone number, asterisks,

**[00:23:37] Tetiana Novik:** Okay.

**[00:23:37] Andriy Sova:** it will like declutter the UI. Also, I think the 5 megabytes for logo, it's kind of too much because logo is usually takes like the small place, you are not forced to like to open it. Like on the high on the bigger screen, so I would say that, yeah, 5 megabytes is too much for logo.

**[00:24:01] Tetiana Novik:** Okay, thanks. And regarding the e-mail, still the question, should we use the same e-mail that was used during the registration or we need to give the option to fill it free for our provider like other e-mail?

**[00:24:15] Diana Lukashchuk:** Yeah, please provide the option to, okay, it is good to prefill this with the same one you used during the sign-in. But yeah, for example, if... The user changed his/her e-mail, but you the old one for registration or one is for invoices and one is for the general usage, so yes. Don't block your users.

**[00:24:47] Tetiana Novik:** So the next one is text settings. So the same, the preliminary layout of the screen with two options, with two options for design and also some settings for the text name. It's up to 30 characters and maybe we will use the same story. with your comments and no digits are allowed. For the text rate, it is digits and one decimal point only. No letters are allowed. It's up to three decimal places. For the percentage, it's from zero to 100 and shown without extra 0. And how it works, saving settings, so both fields are mandatory. So once saved, the text is automatically applied to all estimates and invoices. And the same rule, until then, the provider can still create estimates and invoices, but no text will be applied or shown in these documents. And additional option if the provider previously used the text, but later becomes. Text, so the text name field will be cleared automatically. And cannot be. documents and already created and sent documents retain their original text settings. If you don't have any questions, so the next one is time zone. How it works, it will display only in text and time zone settings. Calendar visit times are shown without it. It will work as automatic detection, so the time zone is detected once when the provider first logs in the application based on their foreign settings. It stays unchanged when the provider travels and no location access is required during the first entrance to the application. A provider can change the time zone manually at any time and after time zone change, Existing calendar visits and dates of sent documents stay unchanged. The new time zone applies to future visits and unsent to the new documents. And if a provider logs to the application for the first time outside the US, the system will set Eastern Time by default and will have the message Eastern Time is set by default. Please select the correct time zone in settings. and daylight saving time, it will also work automatically. And the last one, account, when our provider can reset his password to his account. It is also with preliminary layout on the screen. It is quite simple as usual, so our provider should enter the current Password after that, enter a new password, after enter the new password again, tap change password, and to have saved message after that, he stays signed in. Also, if the current password is wrong, he will get the message, "Wrong current password." If the new password breaks the rules, he will get the message at least 8 characters with a capital letter and a digit. If the two new entries don't match, he will get the message, passwords don't match. And if it matches the current one, he will get the message, the new password must be different from the current one. And also we have here the button sign out. to leave the session on the device and to return to the sign-in screen. If you have any questions. If no, that's the end of our presentation and that's all the information we would like to share with you on this meeting.

**[00:29:04] Andriy Sova:** Is good.

**[00:29:06] Tetiana Novik:** Thanks.

**[00:29:11] Alevtyna Korolova:** I don't have any comments.

**[00:29:14] Andriy Sova:** Yes, same here.

**[00:29:15] Alevtyna Korolova:** From business side.

**[00:29:21] Andriy Sova:** Yeah, by the way, here, while adding this current and new password and all the security fields, provide an option to see what user actually typed in. Maybe this closed and opened eye on the right side of the input, something like that.

**[00:29:35] Tetiana Novik:** Yeah. Which mark us in green? Any other?

**[00:29:43] Diana Lukashchuk:** But you will, will you provide like more detailed design for these layouts or not? Because I have a lot of comments, but I would like to disturb your thoughts.

**[00:29:56] Tetiana Novik:** I can share with you by mail and you can write down all the comments for us.

**[00:29:57] Diana Lukashchuk:** Or?

**[00:30:01] Tetiana Novik:** We'll appreciate it and we'll take it into account.

**[00:30:05] Diana Lukashchuk:** Okay, okay, okay, let it be cool. But in general, yeah, good job.

**[00:30:10] Tetiana Novik:** Thank you. So, we can...

**[00:30:20] Diana Lukashchuk:** I believe till the end of the next week. We'll see some kind of demo or not. What are your plans?

**[00:30:33] Nazarii Horchynskyi:** Yeah, actually, we now have to figure out some challenges with deployment. It's almost set it up, but there are still some small details that we have to figure out. And I guess till the next week, yeah, we will have some like demo. I guess our QAs will test it and... We will send you a link where you can buy yourself, test what we have done.

**[00:31:04] Diana Lukashchuk:** Oh.

**[00:31:04] Andriy Sova:** Are you planning to have some kind of a Global Admin account, or something,

**[00:31:05] Alevtyna Korolova:** Ohh.

**[00:31:08] Andriy Sova:** or something for now?

**[00:31:10] Nazarii Horchynskyi:** Yeah, that actually would be good. We need some Admin account to simplify management of our system. We will discuss it a little bit later, because now we still... needs to find the places where we need to organize. Is this in such ways, so?

**[00:31:39] Andriy Sova:** Yeah. I think about the management of it, so...

**[00:31:48] Nazarii Horchynskyi:** Yeah, yeah.

**[00:31:55] Diana Lukashchuk:** But please, if you, yeah, please hold on, sorry.

**[00:31:56] Alevtyna Korolova:** Yeah, the channel, Marta. Yeah, please. Yeah, before giving the design to work, so yeah, I would ask you to share to share it so that clients could review it. So, how it will work in real projects. Of course, we will have maybe dedicated. The designer for this part of the job, but before starting developing something, it is, yeah, needed to agree with the client, so, yeah,

**[00:32:30] Andriy Sova:** I don't like the design. Can you make it more fancy?

**[00:32:31] Alevtyna Korolova:** OK. Not flat, yeah.

**[00:32:37] Andriy Sova:** Just joking.

**[00:32:38] Alevtyna Korolova:** Yeah, we will not do like this. Yeah, guys, Diana, Andriy,

**[00:32:40] Andriy Sova:** Yeah.

**[00:32:42] Alevtyna Korolova:** maybe we can agree on the next meeting right now. So the same time, the same thing. Will it work?

**[00:32:49] Andriy Sova:** Yeah, yeah.

**[00:32:50] Diana Lukashchuk:** See.

**[00:32:50] Alevtyna Korolova:** Yeah. Yeah, okay, so yeah, you can duplicate this meeting for the next week.

**[00:32:58] Marta Martsinko:** Okay.

**[00:32:59] Alevtyna Korolova:** Okay, yeah, thank you very much, team. Good luck.

**[00:33:03] Andriy Sova:** Yeah, thank you.

**[00:33:03] Tetiana Novik:** Thank you. Thank you. Have a good day. Goodbye.

**[00:33:03] Alevtyna Korolova:** Thank you guys. Goodbye, Mexico. Thank you. Thank you. Bye. Bye.

**[00:33:05] Roman Melnychuk:** Thank you. See you. Bye.

**[00:33:06] Andriy Sova:** a good one. Bye.

**[00:33:08] Nazarii Horchynskyi:** Bye.

**[00:33:10] Andriy Kravchenko:** Bye.
