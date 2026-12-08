from datetime import date
from random import choice
from typing import Literal
from pydantic import BaseModel, Field

Level = Literal["Beginner", "Intermediate", "Advanced"]
Category = Literal[
    "Everyday life",
    "Education",
    "Technology",
    "Work",
    "Society",
    "Business",
    "Open topic",
]

# Each subject can be approached as a personal observation, a trade-off or a proposal.
SUBJECTS = {
    "Everyday life": [
        "a small habit that makes your day easier",
        "a meal you enjoy sharing",
        "a place where you like to think",
    ],
    "Education": [
        "learning something outside a classroom",
        "studying with a friend",
        "giving students more choice",
    ],
    "Technology": [
        "putting a phone away during a conversation",
        "using maps on a phone",
        "learning with videos",
    ],
    "Work": [
        "asking a colleague for help",
        "giving useful feedback",
        "working from home",
    ],
    "Society": [
        "sharing public spaces",
        "helping a neighbour",
        "making buses easier to use",
    ],
    "Business": [
        "buying from local shops",
        "starting a small business",
        "listening to customers",
    ],
    "Open topic": [
        "changing your mind",
        "trying something for the first time",
        "making time for a hobby",
    ],
}
FRAMES = {
    "Beginner": "Tell us about {}.",
    "Intermediate": "What are the benefits and drawbacks of {}?",
    "Advanced": "Make a case for changing how people approach {}.",
}
WORDS = {
    "Beginner": [
        ("habit", "something you do regularly"),
        ("because", "introduces a reason"),
        ("example", "one case that shows your point"),
    ],
    "Intermediate": [
        ("whereas", "introduces a contrast"),
        ("benefit", "a helpful result"),
        ("drawback", "a disadvantage"),
    ],
    "Advanced": [
        ("assumption", "an idea taken as true"),
        ("alternative", "another possible choice"),
        ("consequence", "a result of an action"),
    ],
}


class TopicRequest(BaseModel):
    category: Category = "Everyday life"
    level: Level = "Beginner"
    previous: str = Field("", max_length=300)


class Setup(TopicRequest):
    proficiency: Level | None = None
    topic: str = Field(min_length=3, max_length=300, pattern=r"\S")
    prep: Literal[30, 60, 120, 300] = 30
    speak: Literal[30, 60, 120, 180, 300] = 60
    hints: bool = True
    locale: Literal["en"] = "en"


def topic_for(req, daily=False):
    choices = [FRAMES[req.level].format(s) for s in SUBJECTS[req.category]]
    title = (
        choices[date.today().toordinal() % len(choices)]
        if daily
        else choice([s for s in choices if s != req.previous])
    )
    return {"topic": title, "category": req.category, "level": req.level}


CATEGORY_STARTERS = {
    "Everyday life": "Picture one moment from your day. What happened?",
    "Education": "Think of a time someone learned something. What helped?",
    "Technology": "Who uses this technology, and what are they trying to do?",
    "Work": "Picture a conversation at work. What did someone need?",
    "Society": "Who in your community would notice this first?",
    "Business": "Picture a customer or shop owner. What matters to them?",
    "Open topic": "Which moment or example brings your topic to life?",
}
FOLLOW_UPS = {
    "Beginner": [
        "What is the one thing you want to say about it?",
        "Why does it matter to you?",
    ],
    "Intermediate": [
        "Who benefits, and how?",
        "When might the same idea work less well?",
    ],
    "Advanced": [
        "What change would you argue for?",
        "What objection would a listener raise, and how would you answer?",
    ],
}


def hints(level, category, topic):
    # An edited or original prompt may have nothing to do with the selected category.
    curated = any(
        topic == FRAMES[level].format(subject) for subject in SUBJECTS[category]
    )
    starter = CATEGORY_STARTERS[category if curated else "Open topic"]
    return {
        "ideas": [starter, *FOLLOW_UPS[level]],
        "words": WORDS[level],
        "structure": ["Point", "Reason", "Example", "Closing"],
    }
