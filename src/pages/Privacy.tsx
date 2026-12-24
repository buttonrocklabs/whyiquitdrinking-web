import LegalPage, { Blank, List, Section } from '@/components/legal/LegalPage'

export default function Privacy() {
  return (
    <LegalPage title="Privacy Policy" updated={<Blank>date this goes live</Blank>}>
      <p className="mt-6 text-body text-ink">
        This page says what we collect when you use whyiquitdrinking.com, what we do with it, and how you take it
        back. We wrote it to match what the site does today.
      </p>

      <Section title="Who runs this site">
        <p>
          Why I Quit Drinking is run by Greg Falconer and Brad McLeod as a joint venture. The legal owner is{' '}
          <Blank>legal entity name, or confirm it is the two of them as partners</Blank>, at{' '}
          <Blank>mailing address</Blank>. Button Rock Labs built the site and hosts it for us.
        </p>
        <p>
          Questions or requests: <Blank>contact email address</Blank>.
        </p>
      </Section>

      <Section title="What we collect">
        <p>We only collect what you give us on the Share page, plus a few small counts.</p>
        <List>
          <li>
            <strong>Your story.</strong> The text you write, up to 4,000 characters, and the name you want shown. The
            name is optional.
          </li>
          <li>
            <strong>Your photos.</strong> One photo, or a before and after pair, and the month and year each was
            taken. Your browser shrinks each photo to a JPEG before it uploads.
          </li>
          <li>
            <strong>Your email address.</strong> We ask only if you send a before and after pair. We use it to send
            you your private link. A story with no photo pair needs no email.
          </li>
          <li>
            <strong>Your choices.</strong> We keep which uses you agreed to, that you said you are 18 or older (photo
            pairs), the exact wording you saw, and the time you agreed.
          </li>
          <li>
            <strong>Your private link.</strong> We keep a scrambled copy (a hash) of the link, never the link itself.
            That scrambled copy is how the site finds your story when you open the link.
          </li>
          <li>
            <strong>Moderator notes.</strong> If a moderator rejects a story or takes one down, we write down the
            reason.
          </li>
          <li>
            <strong>Counts for each pin.</strong> When someone arrives from one of our Pinterest pins, we save the
            pin&apos;s ID, what happened (a visit, a click on the Sober Motivation link, or a story sent), and the
            time. We do not save who the visitor was. No IP address, no cookie, no browser details.
          </li>
          <li>
            <strong>Abuse limits.</strong> To stop spam we count how many stories come from one network address and
            how many link emails go to one email address. We store only a scrambled version of each, and the counts
            are deleted within about two days.
          </li>
        </List>
        <p>
          Like any website host, Cloudflare sees visitors&apos; IP addresses when they load the site. We do not copy
          them into our own records.
        </p>
        <p>
          We do not have accounts, ads or analytics tools on the site, and we do not set cookies. Your browser keeps a
          pin ID in session storage so we can count a visit once. It clears when you close the tab.
        </p>
      </Section>

      <Section title="What we use it for">
        <List>
          <li>To review your story before it goes on the site.</li>
          <li>To show approved stories on the storyboard and on each story&apos;s own page.</li>
          <li>To make pins from your photos, only if you ticked that box.</li>
          <li>To send you your private link and answer you if you write to us.</li>
          <li>To keep a record of what you agreed to.</li>
          <li>To see which pins bring people to the site, and to stop spam.</li>
        </List>
        <p>We do not sell your information. We do not use it for ads.</p>
      </Section>

      <Section title="Who can see it">
        <List>
          <li>
            <strong>Everyone.</strong> Once a story is approved, its text, your display name, and your photos (with
            the month and year) are public. Search engines may find them. Please do not put anything in your story or
            photos that you would not want strangers to see.
          </li>
          <li>
            <strong>Moderators.</strong> The people who review stories can see everything you sent, including photos
            and anything waiting for review. We do not show moderators your email address on the review page.
          </li>
          <li>
            <strong>Pinterest.</strong> If you ticked the pin boxes, we post your photos on our own pins and other
            social posts that link back to your story. If you ticked the Sober Motivation box, we also post one pin on
            the Sober Motivation Pinterest board. Pinterest has its own privacy rules.
          </li>
          <li>
            <strong>Companies that help us run the site.</strong> Cloudflare hosts the site and stores stories and
            photos. Brevo sends our emails, so it sees your email address and your private link email. Google Fonts
            supplies the site&apos;s fonts, so when a page loads, your browser asks Google for them and Google can see
            your IP address.
          </li>
          <li>
            <strong>Anyone the law requires.</strong> If a valid legal request forces us to share something, we may
            have to.
          </li>
        </List>
        <p>
          The site has a small link to Sober Motivation in the footer. Sober Motivation is a separate app with its own
          privacy policy. We do not send it your story or your email.
        </p>
      </Section>

      <Section title="Taking your story or photos down">
        <p>
          You can take your photos down, or your whole story, at any time. Use your private link. If you sent a photo
          pair, we emailed it to you. If you sent a story without photos, the link was shown on the page when you
          submitted, so save it then.
        </p>
        <List>
          <li>
            <strong>Remove photos.</strong> We delete the photo files and they stop showing on the site. Your written
            story stays up.
          </li>
          <li>
            <strong>Remove your story.</strong> We delete your photos, blank out your story text and name, and delete
            your email address. The page for your story stops showing it.
          </li>
          <li>
            <strong>Our pins.</strong> When you remove something, we get a notice and take down any pin we made from
            it.
          </li>
        </List>
        <p>
          A page your browser or ours already loaded can keep showing a photo for up to five minutes after you remove
          it. We cannot take back copies other people saved, such as someone who saved one of our pins on Pinterest, or
          took a screenshot.
        </p>
        <p>
          If you lost your link, write to <Blank>contact email address</Blank>. <Blank>how we will confirm it is your
          story before taking it down</Blank>
        </p>
      </Section>

      <Section title="How long we keep it">
        <List>
          <li>An approved story stays on the site until you or we take it down.</li>
          <li>
            If a moderator rejects a story, we delete its photos right away. We keep the written text and the reason.{' '}
            <Blank>how long we keep rejected stories, or delete them on a schedule</Blank>
          </li>
          <li>
            When you remove your whole story, we keep a bare record of your choices: the wording you agreed to, the
            time, and the scrambled link. It holds no name, story, photo or email. It lets us show what you chose.
          </li>
          <li>
            If you remove only your photos, your email address stays on file so your link keeps working.{' '}
            <Blank>confirm we should keep it, or delete it at that point</Blank>
          </li>
          <li>
            Our host keeps backups of the database for a limited time. <Blank>confirm the backup period</Blank>
          </li>
        </List>
      </Section>

      <Section title="Age">
        <p>
          You must be 18 or older to send a story or photos. Photo pairs ask you to confirm it. If we learn that
          someone under 18 sent something, we will take it down.
        </p>
      </Section>

      <Section title="Your rights">
        <p>
          You can ask what we hold about you, ask us to fix it, or ask us to delete it. For most things the private
          link does this for you right away. For anything else, write to us.
        </p>
        <p>
          <Blank>lawyer to confirm whether any state or country privacy law (for example California, Colorado or
          the EU and UK) needs more wording here, such as how to file a request and how fast we answer</Blank>
        </p>
      </Section>

      <Section title="Safety of your information">
        <p>
          We limit who can review stories and we store photos and stories with a well-known host. No website can
          promise perfect safety. A story about quitting drinking is personal. Share only what you are comfortable
          having public.
        </p>
      </Section>

      <Section title="If the site changes hands">
        <p>
          The site may be sold or passed to a new owner one day. If so, your story and your choices go with it, and
          the new owner must keep honoring them. <Blank>lawyer to confirm wording</Blank>
        </p>
      </Section>

      <Section title="Changes to this page">
        <p>
          If we change this page we will update the date at the top. If a change affects how we use stories you
          already sent, we will ask you again.
        </p>
      </Section>

      <Section title="Contact">
        <p>
          <Blank>contact email address</Blank>
          <br />
          <Blank>mailing address</Blank>
        </p>
      </Section>
    </LegalPage>
  )
}
