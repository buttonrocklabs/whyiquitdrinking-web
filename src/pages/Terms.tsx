import LegalPage, { Blank, List, Section } from '@/components/legal/LegalPage'

export default function Terms() {
  return (
    <LegalPage title="Terms of Use" updated={<Blank>date this goes live</Blank>}>
      <p className="mt-6 text-body text-ink">
        These are the rules for using whyiquitdrinking.com. By using the site or sending a story, you agree to them. If
        you do not agree, please do not use the site.
      </p>

      <Section title="Who we are">
        <p>
          The site is run by Greg Falconer and Brad McLeod as a joint venture, <Blank>legal entity name</Blank>, at{' '}
          <Blank>mailing address</Blank>. Contact: <Blank>contact email address</Blank>. In these terms, &quot;we&quot;
          means them.
        </p>
      </Section>

      <Section title="Who can send a story">
        <p>
          You must be 18 or older. Send only your own story, and only photos of yourself. You must be the person who
          took the photo, or have the right to share it.
        </p>
      </Section>

      <Section title="What you give us permission to do">
        <p>
          You keep ownership of your story and photos. When you send them, you give us a free, non-exclusive right to
          use them in the ways you ticked on the form, and only those ways:
        </p>
        <List>
          <li>Show them on whyiquitdrinking.com. Every story needs this one.</li>
          <li>Use your photos on our own Pinterest pins and other social posts that link back to your story.</li>
          <li>Post one pin with your photos on the Sober Motivation Pinterest board.</li>
        </List>
        <p>
          We may crop a photo or adjust its exposure. We will not retouch it beyond that. We may shorten or fix
          formatting in text we show, but we will not change what you meant. <Blank>confirm we edit nothing in the
          text, or say what we may edit</Blank>
        </p>
        <p>
          This permission ends when you remove the story or photos (see below), except for copies others already made
          from public posts.
        </p>
      </Section>

      <Section title="What you promise">
        <List>
          <li>The story is true to your own experience.</li>
          <li>You will not name or describe other people in a way that could identify them without their OK.</li>
          <li>You will not post anything hateful, threatening, sexual, or illegal.</li>
          <li>You will not post ads, links to sell something, or spam.</li>
          <li>You will not post anything that breaks someone else&apos;s rights, such as a photo you do not own.</li>
        </List>
      </Section>

      <Section title="Review and removal by us">
        <p>
          A moderator reads every story before it goes on the site. We may approve it, reject it, or take it down
          later, at our choice. We do this for safety, kindness and the rules above. We do not owe you a reason, though
          we try to give one. A rejected story&apos;s photos are deleted.
        </p>
      </Section>

      <Section title="Taking your story down">
        <p>
          You can remove your photos or your whole story at any time with your private link. Anyone who has that link
          can do this, so keep it to yourself. The{' '}
          <a href="/privacy" className="text-brand underline">
            Privacy Policy
          </a>{' '}
          says exactly what happens when you do.
        </p>
      </Section>

      <Section title="Not medical advice">
        <p>
          Stories on this site are personal experiences. They are not medical advice, and nothing here replaces a
          doctor, a counselor or a treatment program. Quitting alcohol can be dangerous for some people, so talk to a
          health professional before you stop. If you are in crisis in the US, call or text 988.
        </p>
      </Section>

      <Section title="Other sites">
        <p>
          The site links to other sites, such as Sober Motivation and Pinterest. We do not control them and are not
          responsible for what they do.
        </p>
      </Section>

      <Section title="No promises about the site">
        <p>
          We provide the site as it is. We work to keep it running and accurate, but we do not promise it will always
          be available or free of mistakes. <Blank>lawyer to write the warranty disclaimer and limit of liability
          for the owner&apos;s state</Blank>
        </p>
      </Section>

      <Section title="If the site changes hands">
        <p>
          The owners may sell the site or hand it to a new owner. These terms, and your choices about your story,
          carry over. <Blank>lawyer to confirm wording</Blank>
        </p>
      </Section>

      <Section title="Changes and the law">
        <p>
          We may update these terms. The date at the top shows the latest version. If a change affects stories you
          already sent, we will ask you again. These terms follow the laws of <Blank>state, set by the owners and
          lawyer</Blank>.
        </p>
      </Section>

      <Section title="Contact">
        <p>
          <Blank>contact email address</Blank>
        </p>
      </Section>
    </LegalPage>
  )
}
