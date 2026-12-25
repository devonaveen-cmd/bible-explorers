// Bible Explorers content. Topics are DATA, not pages.
// To add a week: copy a topic object, give it a new id, write its items,
// set published:false, then publish it from the Teacher tab (or here).
// Every item: story, portion, scene, 3 questions, one game.
window.BE_TOPICS = [
  {
    id: "seven-miracles-sabbath",
    title: "Seven Miracles of Jesus on the Sabbath",
    subtitle: "Six healings + one exorcism",
    date: "2026-12-25",
    portion: "Mark 1, Luke 13-14, John 5 & 9",
    verse: { text: "The Sabbath was made for man, not man for the Sabbath.", ref: "Mark 2:27" },
    scene: "synagogue", image: "images/kid-synagogue-church.jpg",
    published: true,
    items: [
      {
        id: "m1-evil-spirit", image: "images/kid-synagogue.jpg", image2: "images/kid-storybook.jpg", image2Caption: "Jesus taught in the synagogue in Capernaum on the Sabbath (Mark 1:21).", title: "The Evil Spirit in the Synagogue", scene: "synagogue",
        portion: "Mark 1:21-28; Luke 4:31-37",
        story: "On the Sabbath, Jesus was teaching in the synagogue in Capernaum. The people were amazed, because He taught with authority. Suddenly a man with an evil spirit cried out. Jesus spoke firmly: 'Be quiet! Come out of him!' The spirit shook the man and came out with a shriek. Everyone was amazed and asked, 'What is this? Even the evil spirits obey Him!'",
        questions: [
          { q: "Where was Jesus teaching?", options: ["In a boat", "In the synagogue in Capernaum", "On a mountain"], answer: 1 },
          { q: "What did Jesus say to the evil spirit?", options: ["Come back later", "Be quiet! Come out of him!", "Hide from Me"], answer: 1 },
          { q: "How did the people feel?", options: ["Bored", "Amazed", "Sleepy"], answer: 1 }
        ],
        game: { type: "quiz", title: "Lightning Quiz", questions: [
          { q: "On what day did this happen?", options: ["The Sabbath", "A market day", "A wedding day"], answer: 0 },
          { q: "Jesus taught with...", options: ["Fear", "Authority", "A whisper"], answer: 1 },
          { q: "Who obeyed Jesus?", options: ["Only the wind", "Even evil spirits", "Nobody"], answer: 1 }
        ]}
      },
      {
        id: "m2-mother-in-law", image: "images/kid-bedside-home.jpg", image2: "images/kid-peter-house.jpg", image2Caption: "Peter's house in Capernaum, where she got up and served them (Mark 1:31).", title: "Peter's Mother-in-Law Healed", scene: "house",
        portion: "Matthew 8:14-15; Mark 1:29-31; Luke 4:38-39",
        story: "After the synagogue, Jesus went to Simon Peter's house. Peter's mother-in-law was in bed with a high fever. Jesus took her by the hand and helped her up. The fever left her at once, and she began to serve them. That evening, many sick people were brought to Jesus, and He healed them.",
        questions: [
          { q: "Who was sick in Peter's house?", options: ["Peter's mother-in-law", "Peter's brother", "A neighbour"], answer: 0 },
          { q: "What did Jesus do?", options: ["Gave medicine", "Took her hand and helped her up", "Told her to rest a week"], answer: 1 },
          { q: "What did she do after being healed?", options: ["Went to sleep", "Began to serve them", "Left the house"], answer: 1 }
        ],
        game: { type: "unscramble", title: "Word Unscramble", words: [
          { scrambled: "VEEFR", answer: "FEVER", hint: "She was sick with a high ___" },
          { scrambled: "LAEHDE", answer: "HEALED", hint: "Jesus ___ her" },
          { scrambled: "EVRES", answer: "SERVE", hint: "Then she began to ___ them" }
        ]}
      },
      {
        id: "m3-withered-hand", image: "images/kid-withered-hand.jpg", image2: "images/kid-synagogue-light.jpg", image2Caption: "In the synagogue on the Sabbath, Jesus said, 'Stretch out your hand' (Mark 3:5).", title: "The Man with the Withered Hand", scene: "synagogue",
        portion: "Matthew 12:9-13; Mark 3:1-6; Luke 6:6-11",
        story: "On another Sabbath, a man with a shrivelled hand was in the synagogue. Some leaders watched Jesus closely, hoping to accuse Him. Jesus asked, 'Is it lawful on the Sabbath to do good or to do evil, to save life or to kill?' Then He said to the man, 'Stretch out your hand.' The man stretched it out, and it was completely restored.",
        questions: [
          { q: "What was wrong with the man?", options: ["He could not see", "His hand was shrivelled", "He had a fever"], answer: 1 },
          { q: "What did Jesus ask the leaders?", options: ["Who is hungry?", "Is it lawful to do good on the Sabbath?", "Who built this place?"], answer: 1 },
          { q: "What happened when the man stretched out his hand?", options: ["Nothing", "It was completely restored", "It hurt more"], answer: 1 }
        ],
        game: { type: "wordsearch", title: "Word Search", words: ["SABBATH", "HEALED", "HAND", "GOOD", "JESUS"] }
      },
      {
        id: "m4-bethesda", image: "images/kid-bethesda.jpg", image2: "images/kid-rolled-mat.jpg", image2Caption: "His rolled-up mat by the pool — 'Pick up your mat and walk.'", title: "The Man at the Pool of Bethesda", scene: "pool",
        portion: "John 5:1-18",
        story: "By the Sheep Gate in Jerusalem was a pool called Bethesda, where many sick people waited. One man had been ill for 38 years. Jesus asked him, 'Do you want to get well?' Then Jesus said, 'Get up! Pick up your mat and walk.' At once the man was cured; he picked up his mat and walked — even though it was the Sabbath.",
        questions: [
          { q: "How long had the man been ill?", options: ["3 years", "18 years", "38 years"], answer: 2 },
          { q: "What was the pool called?", options: ["Bethesda", "Siloam", "Jordan"], answer: 0 },
          { q: "What did Jesus tell him to pick up?", options: ["A stone", "His mat", "A basket"], answer: 1 }
        ],
        game: { type: "fillblank", title: "Fill in the Verse", verse: "Jesus said to him, 'Get up! Pick up your ___ and ___' (John 5:8).",
          blanks: [ { options: ["mat", "book", "cup"], answer: "mat" }, { options: ["sleep", "walk", "wait"], answer: "walk" } ] }
      },
      {
        id: "m5-bent-woman", image: "images/kid-bent-woman.jpg", image2: "images/kid-bent-tree.jpg", image2Caption: "She straightened up and praised God (Luke 13:13).", title: "The Woman Bent Over for 18 Years", scene: "doors",
        portion: "Luke 13:10-17",
        story: "Jesus was teaching in a synagogue on the Sabbath. A woman there had been bent over for 18 years and could not straighten up at all. Jesus called her forward and said, 'Woman, you are set free from your infirmity.' He placed His hands on her, and immediately she straightened up and praised God.",
        questions: [
          { q: "How long had the woman been bent over?", options: ["8 years", "18 years", "80 years"], answer: 1 },
          { q: "What did Jesus say to her?", options: ["You are set free", "Come back tomorrow", "Sit down"], answer: 0 },
          { q: "What did she do when she straightened up?", options: ["Ran away", "Praised God", "Cried quietly"], answer: 1 }
        ],
        game: { type: "crossword", title: "Clue Words", clues: [
          { clue: "The day of rest when Jesus healed her", answer: "SABBATH" },
          { clue: "She ___ God after being healed", answer: "PRAISED" },
          { clue: "Jesus set her ___", answer: "FREE" }
        ]}
      },
      {
        id: "m6-dropsy", image: "images/kid-banquet.jpg", image2: "images/kid-dinner-well.jpg", image2Caption: "Jesus asked about a son or an ox fallen into a well on the Sabbath (Luke 14:5).", title: "The Man with Dropsy at Dinner", scene: "table",
        portion: "Luke 14:1-6",
        story: "One Sabbath, Jesus went to eat at the house of a prominent Pharisee. A man suffering from dropsy — his body swollen with fluid — was there. Jesus asked the experts, 'Is it lawful to heal on the Sabbath or not?' They stayed silent. So Jesus took hold of the man, healed him, and sent him on his way.",
        questions: [
          { q: "Where was Jesus eating?", options: ["At a Pharisee's house", "In a boat", "In the temple courts"], answer: 0 },
          { q: "What was the man suffering from?", options: ["Blindness", "Dropsy", "A fever"], answer: 1 },
          { q: "How did the experts answer Jesus?", options: ["They shouted", "They stayed silent", "They sang"], answer: 1 }
        ],
        game: { type: "matching", title: "Matching Pairs", pairs: [
          { left: "Dropsy", right: "Body swollen with fluid" },
          { left: "Pharisee", right: "A religious leader" },
          { left: "Sabbath", right: "The day of rest" },
          { left: "Healed", right: "Made completely well" }
        ]}
      },
      {
        id: "m7-born-blind", image: "images/kid-siloam-steps.jpg", image2: "images/kid-siloam.jpg", image2Caption: "Mud on his eyes, then washing at Siloam — he came home seeing.", title: "Sight for the Man Born Blind", scene: "pool",
        portion: "John 9:1-16",
        story: "Jesus saw a man who had been blind from birth. He made mud with saliva, put it on the man's eyes, and said, 'Go, wash in the Pool of Siloam.' The man went and washed, and came home seeing! It was a Sabbath day. Neighbours asked how his eyes were opened, and he told them about Jesus.",
        questions: [
          { q: "What did Jesus put on the man's eyes?", options: ["Oil", "Mud", "Water only"], answer: 1 },
          { q: "Where did Jesus send him to wash?", options: ["Pool of Bethesda", "Pool of Siloam", "River Jordan"], answer: 1 },
          { q: "How did the man come home?", options: ["Still blind", "Seeing", "With a guide"], answer: 1 }
        ],
        game: { type: "sequence", title: "Story Steps", steps: [
          "Jesus saw the man born blind",
          "Jesus made mud and put it on his eyes",
          "Jesus sent him to the Pool of Siloam",
          "The man washed",
          "The man came home seeing"
        ]}
      }
    ]
  },
  {
    id: "parables-of-jesus",
    title: "Parables of Jesus",
    subtitle: "Stories Jesus told to teach big truths",
    date: "",
    portion: "Luke 15, Luke 10, Matthew 13",
    verse: { text: "He who has ears, let him hear.", ref: "Matthew 13:9" },
    scene: "road", image: "images/kid-lake-teaching.jpg",
    published: false,
    items: [
      {
        id: "p1-prodigal", image: "images/kid-father-house.jpg", image2: "images/kid-feast-robe.jpg", image2Caption: "The best robe, a ring, sandals, and a feast (Luke 15:22-23).", title: "The Prodigal Son", scene: "hills", portion: "Luke 15:11-32",
        story: "A younger son asked for his share of his father's money and went to a far country, where he wasted it all. Hungry and sorry, he decided to go home and say, 'Father, I have sinned.' But while he was still far away, his father saw him, ran to him, hugged him, and threw a feast. God rejoices like that when we come back to Him.",
        questions: [
          { q: "What did the younger son waste?", options: ["His father's money", "His shoes", "His time only"], answer: 0 },
          { q: "What did the father do when he saw his son?", options: ["Turned away", "Ran to him and hugged him", "Sent a servant"], answer: 1 },
          { q: "This story shows God's...", options: ["Anger", "Welcoming love", "Silence"], answer: 1 }
        ],
        game: { type: "sequence", title: "Story Steps", steps: ["The son asked for his share", "He wasted it in a far country", "He decided to go home", "His father ran to hug him", "They celebrated with a feast"] }
      },
      {
        id: "p2-good-samaritan", image: "images/kid-samaritan-road.jpg", image2: "images/kid-inn-door.jpg", image2Caption: "The inn, where the Samaritan paid for the man's care.", title: "The Good Samaritan", scene: "road", portion: "Luke 10:25-37",
        story: "A man was beaten by robbers and left half dead on the road. A priest and a Levite saw him and passed by. But a Samaritan stopped, cleaned and bandaged his wounds, put him on his own donkey, and paid an innkeeper to care for him. Jesus said, 'Go and do likewise.'",
        questions: [
          { q: "Who stopped to help?", options: ["A priest", "A Levite", "A Samaritan"], answer: 2 },
          { q: "What did he do with the man's wounds?", options: ["Ignored them", "Cleaned and bandaged them", "Covered them with leaves"], answer: 1 },
          { q: "Jesus said: 'Go and...'", options: ["Do likewise", "Rest now", "Tell no one"], answer: 0 }
        ],
        game: { type: "matching", title: "Matching Pairs", pairs: [
          { left: "Priest", right: "Passed by" }, { left: "Samaritan", right: "Stopped and helped" },
          { left: "Innkeeper", right: "Cared for the man" }, { left: "Neighbour", right: "Anyone who needs help" }
        ]}
      },
      {
        id: "p3-sower", image: "images/kid-four-soils.jpg", image2: "images/kid-sower-field.jpg", image2Caption: "Seed on good soil grew and produced a harvest (Matthew 13:8).", title: "The Sower and the Seeds", scene: "field", portion: "Matthew 13:1-23",
        story: "A farmer scattered seed. Some fell on the path and birds ate it. Some fell on rocky ground and withered. Some fell among thorns and was choked. But some fell on good soil and grew a big harvest. Jesus explained: the seed is God's word, and good soil is a heart that hears, understands, and grows.",
        questions: [
          { q: "What is the seed in this story?", options: ["Money", "God's word", "Wheat only"], answer: 1 },
          { q: "Where did seed grow best?", options: ["On the path", "Among thorns", "On good soil"], answer: 2 },
          { q: "Good soil means a heart that...", options: ["Hears and grows", "Forgets quickly", "Never listens"], answer: 0 }
        ],
        game: { type: "unscramble", title: "Word Unscramble", words: [
          { scrambled: "DESE", answer: "SEED", hint: "The farmer scattered ___" },
          { scrambled: "LIOS", answer: "SOIL", hint: "Good ___ grows a harvest" },
          { scrambled: "SHTAVER", answer: "HARVEST", hint: "Good soil grows a big ___" }
        ]}
      },
      {
        id: "p4-lost-sheep", image: "images/kid-lost-sheep.jpg", image2: "images/kid-shepherd-fold.jpg", image2Caption: "He left the ninety-nine and searched for the one that was lost (Luke 15:4).", title: "The Lost Sheep", scene: "hills", portion: "Luke 15:1-7",
        story: "A shepherd had 100 sheep. One wandered away and was lost. He left the 99 in the open country and searched until he found it. Then he joyfully put it on his shoulders, came home, and called his friends to rejoice. Jesus said heaven rejoices over one sinner who repents.",
        questions: [
          { q: "How many sheep did the shepherd have?", options: ["10", "50", "100"], answer: 2 },
          { q: "What did he do about the one lost sheep?", options: ["Forgot it", "Searched until he found it", "Bought another"], answer: 1 },
          { q: "Heaven rejoices when...", options: ["One person turns back to God", "It rains", "Sheep sleep"], answer: 0 }
        ],
        game: { type: "quiz", title: "Lightning Quiz", questions: [
          { q: "How many sheep stayed behind?", options: ["99", "90", "9"], answer: 0 },
          { q: "The shepherd carried the sheep on his...", options: ["Cart", "Shoulders", "Head"], answer: 1 },
          { q: "He called his friends to...", options: ["Work", "Rejoice", "Eat"], answer: 1 }
        ]}
      }
    ]
  }
];
