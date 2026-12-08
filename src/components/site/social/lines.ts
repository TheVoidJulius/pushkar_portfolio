/** Things Mikuro says about the social features (the lead pre-records these). */
export const SOCIAL_LINES = {
  bonsaiWatered: { mood: "happy", text: "Ooh, the little tree loves that. Thank you for watering it." },
  bonsaiLocal: { mood: "gentle", text: "I'll remember that one on this device. The tree is a bit shy online today." },
  catsFriend: { mood: "excited", text: "Someone else is here, and they brought a ghost cat. Say hi with your cursor." },
  catsCities: { mood: "happy", text: "Look at the little globe. Every glowing dot is a city a cat came from today." },
  satellite: { mood: "excited", text: "Liftoff! Your satellite is in orbit now, and everyone who visits will see it fly." },
  satelliteLocal: { mood: "gentle", text: "Liftoff! It's orbiting on this device for now. The sky is a bit busy online." },
  satelliteBusy: { mood: "playful", text: "Easy, mission control. Give the launch pad a few minutes to cool down." },
  satelliteLimit: { mood: "playful", text: "That's all four of your satellites in orbit. They're up there for good." },
} as const;

/** One festive line per session while a festival is on (keyed by festival id). */
export const FESTIVE_LINES = {
  diwali: { mood: "happy", text: "Happy Diwali! I lit a few tiny diyas around the site. Mind the flames, they are warm." },
  holi: { mood: "excited", text: "Happy Holi! The whole planet is getting colourful. I am not responsible for any powder on my fur." },
  navratri: { mood: "happy", text: "Shubh Navratri! The site is wearing its marigold lights tonight." },
  rakhi: { mood: "gentle", text: "Happy Raksha Bandhan. Go call your sibling, I will keep the site warm." },
  republic: { mood: "gentle", text: "Happy Republic Day. Fly a tricolour satellite for me tonight." },
  independence: { mood: "gentle", text: "Happy Independence Day. Fly a tricolour satellite for me tonight." },
  newyear: { mood: "excited", text: "Happy New Year! Launch a satellite, it's the closest thing I have to fireworks." },
  december: { mood: "happy", text: "It is December. The planet down below is chilly, so I put on my warmest fur. Cosy." },
} as const;

/** What Mikuro says when she changes outfit in her wardrobe (see momo/wardrobe). */
export const WARDROBE_LINES = {
  chrome: { mood: "happy", text: "Back to classic chrome. Shiny, liquid, and very me." },
  winter: { mood: "excited", text: "Beanie on, scarf on. Now I can stay out in the snow all night." },
  hacker: { mood: "playful", text: "Hood up. I'm in. Don't ask what I'm hacking, it's just my cat flap." },
  royal: { mood: "playful", text: "Solid gold and a bow tie. You may now address me as Your Majesty." },
} as const;
