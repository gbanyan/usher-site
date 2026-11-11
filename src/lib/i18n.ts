export type SiteLocale = "zh-TW" | "en";

/**
 * First-stage English copy is intentionally kept in one place while the CMS
 * translation model is being designed. Editorial content from the CMS should
 * move here only when it has an approved English translation.
 */
export const EN_COPY = {
  organizationName: "Taiwan Usher Syndrome and Deafblind Association",
  organizationShortName: "Taiwan Usher Syndrome and Deafblind Association",
  languageName: "English",
  languageSwitchLabel: "繁體中文",
  nav: {
    about: "About",
    usherSyndrome: "Usher Syndrome",
    purpose: "Purpose",
    structure: "Organizational Structure",
    message: "President's Message",
    logo: "Logo",
    relatedNews: "News",
    resources: "Resources",
    documents: "Documents",
    guides: "Guides",
    stories: "Stories",
    updates: "Updates",
    notices: "Notices",
    blog: "Blog",
    contact: "Contact Us",
  },
  home: {
    slides: [
      {
        title: "Taiwan Usher Syndrome and Deafblind Association",
        content:
          "Providing support, care, and resource connections for deafblind people and their families.",
        button: "About Us",
      },
      {
        title: "Usher Syndrome Support Group",
        content:
          "We are individuals living with both vision and hearing loss, and their families. Together, we support one another, so no one has to face the journey alone.",
        button: "Our Community",
      },
      {
        title: "Deafblindness",
        content:
          "Supporting individuals and families facing similar challenges, and helping one another navigate the difficulties of everyday life.",
        button: "Contact Us",
      },
    ],
    featureHeading: "What is Usher Syndrome?",
    features: [
      {
        name: "What is Usher Syndrome?",
        icon: "search",
        content:
          "Usher syndrome is a rare genetic disorder affecting an estimated 400,000 people worldwide. Its primary characteristics are congenital hearing loss and retinitis pigmentosa, which affects the eyes. Some people with Usher syndrome may also experience balance issues.",
      },
      {
        name: "Hearing Loss",
        icon: "headphone",
        content:
          "People with Usher syndrome may experience hearing loss at birth or progressively as they grow. This is primarily sensorineural hearing loss, typically affecting mid-to-high frequencies.",
      },
      {
        name: "Retinitis Pigmentosa",
        icon: "eye",
        content:
          "Usher syndrome causes retinitis pigmentosa. The affected retina gradually degenerates, leading to night blindness and a narrowed visual field, often referred to as tunnel vision—a condition where only central vision remains.",
      },
      {
        name: "Balance Issues and Others",
        icon: "balance",
        content:
          "Some types of Usher syndrome involve mild to severe balance issues. There are also case reports of loss of smell and taste. Clinically, Usher syndrome is traditionally classified by symptom severity and disease progression.",
      },
    ],
    communityTitle: "Deafblind Community Challenges",
    communityContent:
      "In Taiwan, beyond individuals with Usher syndrome, a small and often overlooked population experiences combined vision and hearing impairment arising from various causes, including confirmed or suspected pathogenic genetic variants and acquired conditions. These individuals face significant challenges in accessing and interacting with the world, as both vision and hearing—two essential channels of communication—are compromised.\n\nDue to the small size of this population and the unique challenges associated with dual sensory impairment, conventional accessibility solutions and support services often fail to adequately address their needs. Furthermore, the rarity and genetic heterogeneity of these conditions make it particularly difficult to attract sufficient attention, medical research, and healthcare resources, even within the rare disease community.\n\nRecognizing these shared challenges, our association is committed to supporting individuals with Usher syndrome and others living with combined vision and hearing impairment, fostering mutual support, improving access to resources, and ensuring that no one has to face these challenges alone.",
    storiesButton: "Our Community",
    storiesTitle: "Patient Stories",
    storiesFallback:
      "These stories are currently presented in Chinese. The original stories remain available below.",
    storiesFallbackLink: "All stories (Chinese)",
    latestNews: "Latest News",
    relatedNews: "News",
    more: "More",
    unavailableTitle: "Latest content temporarily unavailable",
    unavailableDescription:
      "Please refresh the page later, or use the navigation above to explore each content category.",
    supportEyebrow: "Volunteer · Donate · Partner",
    supportTitle: "All forms of support and sponsorship are welcome!",
    contactButton: "Contact Us",
    documentaryTitle: "A Blissful Audiovisual Concerto",
    documentaryContent:
      "Director: Feng-Ming Hsu\n\nFollowing a year of preparation and more than seven years of filming and postproduction, this documentary tells the story of an Indigenous family living in the remote mountains of Nanao, Taiwan. All three children were born with hearing impairment and, as they entered adolescence, began facing the prospect of progressive vision loss.\n\nThrough intimate, long-term observation, the documentary captures the family's daily struggles, difficult decisions, and unwavering bonds. Interweaving personal stories with advances in molecular genetics and modern technology, the film explores how scientific progress and the enduring love of family offer hope, resilience, and new possibilities as they navigate life's uncertainties and challenges.",
    partners: "Partnerships",
  },
  footer: {
    summary:
      "Dedicated to promoting Usher syndrome research, supporting people with Usher syndrome and their families, and fostering social awareness and understanding of deaf-blindness.",
    quickLinks: "Links",
    social: "Social",
    contact: "Contact",
    address: "Address",
    taxId: "Tax ID",
    email: "Email",
    phone: "Phone",
    external: "(opens in a new window)",
  },
  contact: {
    title: "Contact",
    description: "Please feel free to contact us; we are here to help.",
    donation: "Donation Channels",
    association: "Association",
    associationName: "Association Name",
    legal: "Legal & Registration",
    authority: "Authority",
    registrationLetter: "Registration No.",
    corporateRegistration: "Corporate Reg. No.",
    referToDocuments: "Please refer to the public documents below.",
    certificate: "Registration certificate is publicly available:",
    social: "Social",
    line: "LINE Group",
    lineDescription: "Join our LINE group to connect with other people in the community.",
    facebook: "Facebook Group",
    facebookDescription: "Follow our latest news and event updates.",
    taxId: "Tax ID",
    email: "Email",
    phone: "Phone",
    address: "Address",
  },
  accessibility: {
    skip: "Skip navigation and go to main content",
    home: "Home",
    hero: "Homepage hero carousel",
  },
} as const;

export const EN_SECTION_LABELS = {
  blog: "Blog",
  notice: "Announcements",
  document: "Documents",
  related_news: "News",
  story: "Stories",
  guides: "Guides",
} as const;
