# User guide

For staff who answer enquiries and keep the website up to date. You need no technical knowledge.

- [Sign in](#sign-in)
- [Answer enquiries](#answer-enquiries)
- [Change the announcement](#change-the-announcement)
- [Change prices, jobs and social links](#change-prices-jobs-and-social-links)
- [Make a report](#make-a-report)
- [Add a colleague](#add-a-colleague)
- [What visitors see](#what-visitors-see)
- [When something goes wrong](#when-something-goes-wrong)

## Sign in

1. Open `/admin` on the website, at <https://solertianovarum.vercel.app/admin>.
2. Enter your email and password and choose **Login**.
3. Enter the six-digit code sent to your email, then choose **Verify OTP**.

A code works once and for 10 minutes. After five wrong tries you need a new one. You stay signed in for 24 hours; on a shared computer, choose **Sign out** when you finish.

**Forgot your password?** Choose **Forgot Password?** and follow the code sent to your email. Changing the password signs you out on every device.

## Answer enquiries

The dashboard opens on the **Inbox**. It checks for new enquiries every minute.

**Find an enquiry.** Choose **New**, **In progress**, **Closed** or **All**. Use **Show** to see one group only, or search by name, email, phone or any word.

| Group | Comes from |
| --- | --- |
| Clients | The "Start a project" form |
| Students | Academy and internship applications |
| Product interest | The Umuhanda Prep and Educatum pages |
| Job applicants | The careers page |
| Messages | The contact page |

**Reply.**

1. Open the enquiry and write your message. The greeting and company signature are added for you, in the language the person was reading.
2. Choose **Send**, or **Send and resolve** if nothing is left to do.

Their answer arrives in the company mailbox, not in the dashboard. You can also call or open WhatsApp from the enquiry when the person left a number.

**Follow up.** Set the **Status** so colleagues know where things stand: New, In progress, Approved, Resolved or Declined. A reply moves a new enquiry to In progress. **Private notes** are for staff only; choose **Save notes** to keep them.

**Write to someone new.** Choose **New email**. Everything sent is listed under **Sent emails**.

**Delete** removes an enquiry for good, with its notes and replies. Use it for spam, or when someone asks you to erase their details.

## Change the announcement

The announcement is the bar at the top of the website. Open **Overview and announcement**.

1. Choose **Add** or **Edit**.
2. Choose a ready message, which fills in every language, or write your own.
3. Write one message per line. Two or more messages slide past in turn.
4. Choose each language and check its text. Where a language is empty, visitors see English.
5. Choose **Save and publish**. It is live at once.

## Change prices, jobs and social links

Open **Website**. Each part has its own save button.

- **Starting prices** are in Rwandan francs. The site converts them to the visitor's currency. An empty price shows "Price on request", and 0 shows "Free".
- **Job openings**: choose **Add a job** and fill in the title, type, place, last day to apply and description. A job leaves the site after its last day. With no jobs, the careers page still invites general applications.
- **Social links** appear as icons at the bottom of the site. Leave a network empty to hide it.

## Manage products

Open **Products** for the list of every product, with how often each was downloaded in the last 30 days and in all. With many products, type in **Find a product**.

- **Order**: use the arrows, then **Save the order**. The first 4 appear on the home page and the first 5 in the footer; the products page shows them all, with a filter by category.
- **Edit** opens one product. Choose **Save the product** when you are done. If a colleague saved the same product in the meantime, your save is refused rather than overwriting theirs: copy your changes, reload, and save again.
- **Status**: *In development* shows the badge and a waiting-list form. *Available* shows "Available now", the downloads, and an **Open** button when the product has a browser link. *Hidden* removes the product from the site, and its page says it was not found.
- **Category** groups products on the products page: education, security, utilities, productivity, media, business, communication or developer tools. A new category needs a developer, because its name is translated.
- **Umuhanda Prep and Educatum** are written into the site and translated into every language. Their status, category, link, downloads and "What's new" change here; ask a developer to change their text. They can be hidden, not deleted.
- **Add a product** for anything new. Give it a name, a tagline, a summary, who it is for, up to 8 features and a picture. Its address, such as `/products/swift-files`, follows the name until you save; changing it later breaks links people saved. A new product is shown in the language you write it in.
- **Pictures** are made smaller before they are uploaded, so any photo or screenshot will do. Describe what each picture shows, for people who cannot see it.

Changes reach visitors within about a minute. Interest in any product arrives in the inbox, under **Product interest**, with the product's name.

### Offer a download

1. Put the file where it can be downloaded quickly, such as a GitHub release or a storage bucket, and copy its `https://` link. For phone apps, use the store page instead.
2. In the product, choose **Add a file**: the system, a label such as "64-bit installer", the version, the release date, the link, the size and what it needs, such as "Windows 10 or later".
3. Add the SHA-256 checksum, so people can check the file is the one you published. On Windows: `certutil -hashfile setup.exe SHA256`. On macOS or Linux: `shasum -a 256 setup.dmg`.
4. Set the status to *Available* and save.

Visitors see their own system's file first. Each download is counted; robots and link previews are not. For a new version, change the link, version, date, size and checksum of the file, and describe the changes under **What's new**.

Sign Windows and macOS installers with a code-signing certificate. Without one, Windows and macOS warn people that the file may be unsafe, which matters most for security software such as an antivirus.

## Add client stories

Open **Client stories** and choose **Add a story**.

1. Paste the client's words as they said or wrote them, with their name, and their role and organization if they agree.
2. Choose the service it is about. The story then also appears on that service's page.
3. Add a photo or logo if you have one; otherwise the site shows their initials.
4. For a case study, open **Case study** and write the title, the challenge, what you did and the result. Numbers make it convincing.
5. Tick **Show on the site** and choose **Save stories**.

Publish a person's words, name and photo only with their written permission. Untick **Show on the site** to keep a story as a draft. The section "What our clients say" appears on the site once one story is published.

## Make a report

1. Choose **Reports** at the top.
2. Choose the report, the dates and the format: PDF, Excel, CSV or Word.
3. Generate it to download, or choose **Send via Email** and enter an address.

Reports cover project requests and academy applications. They contain personal details, so send them only to people who need them.

## Add a colleague

1. Ask the person who manages the hosting to set an invite code (`ADMIN_INVITE_CODE`).
2. Give the code to your colleague privately. They open `/register`, fill in the form and confirm their email with a code.
3. Ask for the invite code to be removed again.

## What visitors see

- **Language and theme** are changed with the icons at the top right.
- **Forms** check the email and phone number as people type. A problem appears in red under the field, and the form is not sent until it is corrected.
- **Phone numbers** must fit the chosen country, so pick the country first.
- **After sending**, the visitor gets a confirmation by email in their language, and the company mailbox gets a notice.

## When something goes wrong

| Problem | What to do |
| --- | --- |
| No sign-in code arrives | Check the spam folder and wait a minute, then ask for a new code. If other emails are missing too, the email settings need attention. |
| "Too many attempts" | Wait 15 minutes. |
| "Please verify your email first" | Enter the code sent when the account was created, or ask for a new one. |
| A change is not on the site | Reload the page. Check that you used the save button of that part. |
| "Not saved" | Check your connection and try again. If it continues, tell the developer what you were doing and when. |
