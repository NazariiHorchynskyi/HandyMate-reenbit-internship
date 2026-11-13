# Client Meeting #3 — 2026.11.12 (transcript)

**Speakers:** Andriy Kravchenko, Nazarii Horchynskyi, Andriy Sova, Alevtyna Korolova, Roman Melnychuk, Marta Martsinko, Tetiana Novik

**[00:00:37] Andriy Kravchenko:** Oh, maybe we can start Nazarii. Ohh, you get ready.

**[00:00:42] Nazarii Horchynskyi:** Okay, if everyone is ready, why not? Soap. Good afternoon, everyone. Today, we would like to give you an update on our progress and show you what we have been working on since our last meeting. Let's take a quick look at today's agenda. I will start with a brief overview of the work we have completed. Then we will move on to a live demo where Andriy will walk you through the implemented functionality. After that, Roman will share. Our plans for the reminder of this week, and finally, Marta will introduce the tasks and priorities we have planned for next week, so let's start with the completed work topic. At the current stage, we have the following: Firstly, account registration, fully implemented account creation with input validation and user-friendly error messages. Secondly, logging, we implemented authentication with secure error handling that. doesn't reveal which credential is incorrect. Then password recovery. We also added the complete email-based password recovery flow, including security token validation, session management, e-mail verification, and notification emails. Then, onboarding, we successfully introduced the initial provider profile setup with optional completion and input validations. Also, we take up shell and navigation points. We created the basic application structure with the jobs and more navigation tabs for now, but... This feature is still in the active development process that we supposed to finish till the end of this week. The next topic that we cover is e-mail verification. Implemented e-mail verification with confirmation links and an in-app reminder banner for unverified e-mail addresses. And last but not least, log out. We had an opportunity for secure sign out that terminates the current devices session across all opened browser tabs. And at the same time, we're keeping sessions on other devices active. So, all these features will be shown next by Andriy in a live demo, where you will be able to see exactly with more details how basic workflow works. After the meeting, we will also share a link to the deployed. deployed application on Azure so you can try it out yourself. If you don't have any questions, Andriy. Can start sharing our demo. OK, Andriy, you're welcome.

**[00:04:17] Andriy Kravchenko:** All right, thank you, Nazarii. So, the first thing I'm going to show is that, yes, we have hosted our application on Azure, and we have a link that can access this site through. So, first, when our user or provider Visits to the link room. Here gets on the sign-in screen, on the sign-in screen, e-mail and password fields are present before they already created the e-mail, but because our users still not created an account, we can do it on the sign-up screen. Or, we can visit the screen from this sign-in, or to create an account link. Um, the switch to... Sign up screen appears. Here we have messages that you can create account and fill in your credentials. It's e-mail and password. For both of these fields, we have applied verification rules. So, for example, for e-mail. I'll fill in both, so I'll show you, so here for e-mail and password, we have. For mail, we have a requirement that they should follow the correct e-mail structure and for the password to have requirements, but it should be at least 8 characters, have one at least capital letter and one digit. You can toggle visibility of passwords by this hide and show buttons, and when user in the correct structure of e-mail, not correct, and... Password, let's see, and we can start with the creating code by pressing the create code button.

**[00:06:25] Andriy Sova:** I'm sorry for interrupting you, but I think that on this screen we need to add the password verification, like when you're entering your password once and then you need to enter it a second time and then compare these

**[00:06:36] Andriy Kravchenko:** Um...

**[00:06:37] Andriy Sova:** passwords with each other. So this password should be equals, just to double check, because you know sometimes user may switch the language. And it may think that it's typing something wrong or right, but it's actually wrong. And it also helps user to memorize the password. So yeah, please, for the next meeting, add the second input password verification or something like that. Password could.

**[00:07:03] Andriy Kravchenko:** Or to.

**[00:07:04] Andriy Sova:** Pass for confirmation, yeah.

**[00:07:06] Andriy Kravchenko:** All right, so thank you. So, after creating an account, we visit the onboarding screen right away. This screen is not mandatory, and it can be skipped. So, on the screen, our provider can fill in the business details, like business name, for example, and phone. So, for this also help for verification rules for name, it's length, so user won't be able to enter too long a name and for phone should be 10 digits and to correspond to a yes form. So, for example, it's try to fill in the wrong form and the message appears. When we fill in the correct link, the message would disappear. So yes, we can keep this step for now and in that case, we'll be able to fill in all these details in the Company settings. Bridge. By pressing continue, we are visiting the default application page. For now, it's a jobs page, but it's a placeholder for now. We added it so we can show all the components we implemented for now. So, I'll just to basically look at this banner component, focus on it. So, this component asks you to confirm e-mail to send documents to the customers, and this e-mail can be recent. So let's look at the e-mail that's been sent. For now, the emails are being sent in spam because the e-mail service domain are being used as default to this provided by your cloud environment, so that... To maybe be in. The limitation for now, the e-mail arrived, and it has text that you can confirm e-mail by the link, and that the link works only for 60 minutes, so that it expires. Let's visit this page. It opens a verification e-mail page that says basically that the e-mail is confirmed and we can continue. This lands us back on the default application screen, and we can see that the banner that said that it should confirm e-mail already disappeared. Next feature that I'm going to show that we implemented is sign out, basically allows the user to finish the session on the current browser. Let's try this out. This sent out on the screen, as well as the normal visitor by the link, so a user can sign in here. It's created. Account, e-mail, and password. So, for now, here e-mail is validated to the structure, so if we enter the wrong structure of e-mail, the message will appear, but if you don't have any other specific messages that would show unnecessary detail, like... If e-mail or password look separately incorrect, so if we have, for example... Incorrect password. change it. The message here appears that both e-mail and password are done much, so we don't reveal which one exactly, and this was done for the safety reasons. Next feature, the last that I'm going to show today, is the reset password. So, if user forgot his password, he can reset it by visiting the page through the forgot password link on this same page. Oh. Up here, we can, if we should fill in the e-mail of where the reset link is going to being sent to, so let's fill in all the existing e-mail. Enter Send to Link.

**[00:12:02] Andriy Sova:** How the system will behave if there is no such user with such e-mail in the system?

**[00:12:08] Andriy Kravchenko:** It wouldn't show for any messages on the screen, but e-mail want to be sent if the e-mail doesn't, is not present in the system.

**[00:12:24] Andriy Sova:** OK, so you so basically trying to find the user by this e-mail address, and if there are if there are no such users then then then this message is silently swallowed, so user won't know if it's correct password or or not, right?

**[00:12:43] Andriy Kravchenko:** The you meant to correct e-mail, right?

**[00:12:45] Andriy Sova:** Yeah, yeah, e-mail, sorry, yeah.

**[00:12:47] Andriy Kravchenko:** Well, yes, so basically, as I see it, it was done as well as for the safety reasons, so nobody will be able to see which e-mail server they used in the system, because this reset the password is public, and we want to review any information on to. accounts that are already created on the system.

**[00:13:14] Andriy Sova:** That is good, that's right, that's right, yeah, OK.

**[00:13:18] Andriy Kravchenko:** So, if e-mail is already present in the system, it's been sent to the user. It also has a text that you can reset password and the link has been expired in 60 minutes as well as account the e-mail.

**[00:13:44] Andriy Sova:** Good.

**[00:13:45] Andriy Kravchenko:** On. We visited the link, and it opens the page where you can set a new password. So.

**[00:13:56] Andriy Sova:** Here and here as well, we need to set this confirm password.

**[00:14:01] Andriy Kravchenko:** Yes, so we wanted. So, yes, we can. Fill in here a new password. And, to the saving of the password that lend us back on the default screen of the application, so that's, yes, so that's basically all the main features for you.

**[00:14:25] Andriy Sova:** Good.

**[00:14:31] Andriy Kravchenko:** Wanted to show on the demo for today. So, if you have any questions, I can answer them.

**[00:14:39] Andriy Sova:** I have one question regarding this message that's shown to user when the password or e-mail are wrong. So it says like password and e-mail doesn't match, but it's kind of misleading, but it's not because it's not clear what they should match to each other. It's not. It's kind of misleading. I would say it's show to users something like the e-mail or password are incorrect. Because that e-mail and password don't match is something like, as I said,

**[00:15:11] Andriy Kravchenko:** All right.

**[00:15:16] Andriy Sova:** it's misleading. It's not clear for user to what they should match to each other or to something else or something like that. It's way easier to say the e-mail or password are invalid or are wrong, something like that.

**[00:15:30] Andriy Kravchenko:** Justice song. Good to note, thank you.

**[00:15:33] Alevtyna Korolova:** Yeah, it's a standard, yeah, it's a standard functionality, so you just can Google it and what is the proper message for this case.

**[00:15:43] Andriy Sova:** Right.

**[00:15:44] Alevtyna Korolova:** From the UEX perspective, yeah, I understand your security concerns, but we do not have a banking app. If we, the user should be notified if he's not registered in the system. So we need to inform here that such account is not found or doesn't exist.

**[00:16:09] Andriy Kravchenko:** Butt. But it will implement it as well.

**[00:16:17] Andriy Sova:** Yeah, I think we can add that to the reset password or forgot password as well. If you're not current here about the security, then yeah, you can add that to this page as well. So for example, if user trying to during the forgot password, enter the password, enter, sorry, during the forgot password, it enters the wrong e-mail, then we should show to user. a clear message that says, such user doesn't exist in our system or something like that.

**[00:16:46] Alevtyna Korolova:** Yeah, maybe he just registered with some other e-mail and forgot about it. I believe everybody might have several males, at least a couple. So he just forgot and tried to use that with a proper e-mail. Yeah.

**[00:17:05] Andriy Kravchenko:** Ortis.

**[00:17:07] Andriy Sova:** Okay, I'm sorry, I'm sorry, Alevtyna. Do you mean like my user logging into the

**[00:17:07] Andriy Kravchenko:** It's nothing.

**[00:17:13] Andriy Sova:** system, when it's registering the account, and then it tries to reset the password with a new e-mail, with other e-mail?

**[00:17:25] Alevtyna Korolova:** I mean, any action he tries to perform, and if this action requires entering emails, so and if such user is not is not existing in our system, so we need to inform, so this account is not found, because I...

**[00:17:39] Andriy Sova:** Yeah, there.

**[00:17:43] Alevtyna Korolova:** Personally, I have been in such a situation. I have maybe 3 personal emails and one corporate. From time to time, I forgot which e-mail I used to register on such and such service. So, yeah.

**[00:18:06] Andriy Sova:** Um, just makes sense, okay.

**[00:18:10] Andriy Kravchenko:** Well done, think you will note that. So, if there's no more questions, Roman will continue to talk about what was what we plan to done to do next week.

**[00:18:27] Roman Melnychuk:** Thank you, Andriy, for the demo. Now I would like to tell you about our plan until the end of the week. First, we will finish the app shell and navigation. Every screen will get a header with its title and the notifications bell. Until notifications are ready, tapping the bell will show coming soon, as we agreed last time. We will also add a back button, the more section with its options and the screen states. loading empty error and content. Second is the company profile. You will be able to edit the business name, add up to two phone numbers, add an address and upload a logo up to 1 MB. As you asked, we will add an optional e-mail field. It will be a prep field with sign up e-mail and you can change it. Required fields will be marked with an asterisk. Third, tax and time zone. In the more tab, you will set your tax rate and choose your time zone. And 4th, password change. In the account section, you will be able to change your current password. That's our plan for this week. Now Marta will tell you what we are going to build next week.

**[00:20:18] Marta Martsinko:** Thank you, Roman. Yeah, next week we will start Epic 2, which is about customers. We will deliver 3 features, the customer card, customer list and search, and delete the customer. Next slide. Let's start with the customer card. The provider taps new customer and the form open from the bottom of the screen. Only the name and e-mail are required. All other fields are optional. This means a provider can save a new customer in a few seconds and complete the details later. A customer can have several phone numbers and addresses. Many customers have a second property, for example, a rental. So each address has a label, home, rental, work, or a custom one. The on-site contact is the person who meets the provider and the address. For example, tenant or a property manager. Private notes are for information such as gate code or large talk. Only the provider can see them. They never appear on estimates, invoices or emails. On the same card, the provider can call the customer with one tap. We also propose one addition. If the provider enter a phone number that already belongs to another customer, the app show a short warning. The provider can then open the existing customer or save anyway. This helps avoid duplicate customers. What do you think about this option?

**[00:21:57] Andriy Sova:** That is good, I think.

**[00:22:00] Alevtyna Korolova:** Yeah, fine, buddy.

**[00:22:04] Marta Martsinko:** Okay, next slide, please. This slide shows the rules for each field. These rules keep the data clean for estimates and invoices later. The name can be up to 100 characters and names with accents are supported too. Also, phone number has 10 digits without the plus one. The same as in the company profile. If the provider pays a number with plus one, the app remove it automatically. Also, address can be up to 250 characters. Each customer can have up to three phone numbers and addresses. And if a field is filled in incorrectly, the provider see a short, clear message directly under that field. Next slide, please. This is customer tab. Customer are sorted alphabetically by name. Under each name, the list shows the phone number rather than the e-mail, because the provider usually needs to call. If there is no phone number, the list shows the address. Search works while typing by part of a name or part of phone number. For example, Carl finds both Carla Diaz and Linda Carter. If there is no match, the app offers to create a new customer with name already filled in. We have also designed the other states of the screen, an empty list, loading, and no connection. Providers often work our doors with a weak signal, so a clear method such as couldn't load, change your signal, and try again is important. Next slide. Next, deleting a customer. This process is simple. The provider opens the card, taps edit and delete customer. The app asks for confirmation and after the customer is deleted. But the invoices are added to the app, this needs more care. If a customer has already received an estimate or invoice, this information must be kept. The customer may still open the document or pay it. The payment is part of the provider profit and record must be kept for two years. The current requirement is to block deletion. In this case, this is saved, but these customers would stay in the list permanently, and over time, the list becomes difficult to use. So we looked at alternatives. Next slide. We compared three options. The first is blocking deletion. It's safe, but the customer list keeps going with old customers. The second is archive. Customers are moved to a separate archive list and can be restored. This works, but It requires an additional tab and restore process, which adds design work and makes the app more complex for the provider. And the third is a soft delete. This is our recommendation. For the provider, it works like a normal delete. they confirm and the customer is removed from the list and from search in the background, whoever is record is kept. Send documents still open for the customer, payments and profit remain correct, and two years of retention requirement is met. This becomes relevant only when invoices are available. So it's not part for the next week. With your approval, we will implement it together with invoices. What do you think about this proposal?

**[00:26:13] Alevtyna Korolova:** I don't remember if we discussed this on the qualification call, but we definitely discussed it with other team. So archive option is the option here. We do not need to delete. because we are not sure if these contacts can be renewed in the future. So, yeah, they should be archived with the possibility to reactivate this elite customer. We do not delete all the linked. invoices and estimates. And if our user wants to make a copy from such estimate, he will see just empty, the customer field will be empty. will not be pre-filled with archived customer data.

**[00:27:13] Marta Martsinko:** Okay.

**[00:27:19] Alevtyna Korolova:** Did I answer your question?

**[00:27:19] Marta Martsinko:** Okay. Yeah, yeah. If I understand right, you choose archive option, yeah.

**[00:27:27] Alevtyna Korolova:** Yeah, yeah.

**[00:27:28] Marta Martsinko:** Okay, thank you. Do you have any questions about this?

**[00:27:35] Alevtyna Korolova:** No, everything looks good.

**[00:27:37] Andriy Sova:** No.

**[00:27:39] Marta Martsinko:** OK. Thank you.

**[00:27:39] Andriy Sova:** I just have one off topic like this is my personal preference. Could you please think about the dark theme? I mean, like the design of the app for it to inherit the system settings.

**[00:28:00] Nazarii Horchynskyi:** Okay, so like...

**[00:28:01] Alevtyna Korolova:** Do you want, we have two options, so do you think we can meet the deadline?

**[00:28:09] Andriy Sova:** Sorry, once again.

**[00:28:12] Alevtyna Korolova:** Do you want to have two color options?

**[00:28:17] Andriy Sova:** Yeah, yeah, something like that. I really prefer to have like, my personal preference is a dark theme because the white color is kind of harder

**[00:28:22] Alevtyna Korolova:** Yeah.

**[00:28:26] Andriy Sova:** to, for my eyes. So yeah, that would be really helpful.

**[00:28:30] Alevtyna Korolova:** Ah, it's like a client's request, yeah, I'm just...

**[00:28:33] Andriy Sova:** Yeah. Yep. So yeah, please consider it and plan and think when you can achieve that.

**[00:28:45] Marta Martsinko:** Okay, okay, thank you.

**[00:28:47] Andriy Sova:** Thank you.

**[00:28:55] Marta Martsinko:** Yeah, thank you for your time. If no one have question, we can finish our presentation for today.

**[00:29:06] Andriy Sova:** That looks good for me.

**[00:29:09] Alevtyna Korolova:** I have an organizational one. Guys, it's very good that you all are participating in the presentation. However, since you decide all to take part in it, I would kindly ask you to switch roles from time to time. Because on the actual project, So demo is conducted by QA, usually, or I don't know, maybe project manager or maybe BA, since business analysts or QA are responsible for requirements capturing and their formalization. and UA is responsible for ensuring everything on its place and works properly. So yes, my personal ask to let girls, since they are responsible for both this task, to handle the

**[00:30:29] Tetiana Novik:** Okay.

**[00:30:30] Alevtyna Korolova:** Place.

**[00:30:31] Tetiana Novik:** Okay.

**[00:30:32] Alevtyna Korolova:** Because, yeah, guys, developers usually, unless it's full out stuff, in outsource projects, demo is handled by QA or B.

**[00:30:48] Tetiana Novik:** No.

**[00:30:49] Alevtyna Korolova:** And yeah, other roles, yes, it would be very good for you to change sometimes, so someone other would start the presentation next time or. Some other time, OK?

**[00:31:05] Tetiana Novik:** King.

**[00:31:05] Marta Martsinko:** Okay, okay. Can we schedule our next meeting?

**[00:31:11] Alevtyna Korolova:** Yes, I remember we agreed on the same time, same day. Or you want to change something.

**[00:31:17] Marta Martsinko:** Okay. Every week we will meet in the same time, yeah. Okay, okay.

**[00:31:28] Alevtyna Korolova:** Okay, that's all.

**[00:31:30] Tetiana Novik:** Yeah.

**[00:31:30] Marta Martsinko:** Yeah.

**[00:31:34] Alevtyna Korolova:** OK, then, yeah, have a nice next week.

**[00:31:38] Marta Martsinko:** Thank you. Have a nice day. Bye.

**[00:31:39] Nazarii Horchynskyi:** And thank you for your time. Have a nice week.

**[00:31:39] Roman Melnychuk:** Thank you. Thank you. You too. Goodbye.

**[00:31:43] Andriy Kravchenko:** Bye.
