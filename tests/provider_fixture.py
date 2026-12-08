"""Synthetic provider output used exclusively by the test suites."""


def coaching_fixture():
    phrase = "I walk each morning"
    reason = "because it helps me think"
    return {
        "strength": {"title": "You give a reason", "evidence": reason},
        "priority_fixes": [
            {
                "category": "content",
                "original_text": phrase,
                "suggested_text": "I walk each morning for __ minutes.",
                "explanation": "A detail helps the listener picture your routine.",
                "practice_prompt": "Add one true detail.",
            },
            {
                "category": "language",
                "original_text": reason,
                "suggested_text": "because walking helps me think",
                "explanation": "Naming the activity makes the reason easier to follow.",
                "practice_prompt": "Name the activity once.",
            },
        ],
        "observations": {
            name: {"title": note, "evidence": quote}
            for name, note, quote in [
                ("grammar", "You use the present tense for a habit.", phrase),
                ("vocabulary", "Morning gives the listener a time.", phrase),
                ("structure", "You support your opening with a reason.", reason),
                ("expression", "You explain what walking does for you.", reason),
                ("relevance", "You describe a personal routine.", phrase),
            ]
        },
        "delivery": {
            "metric": "duration_seconds",
            "observation": "There is room to develop your example in another sentence.",
        },
        "next_exercise": "Describe one morning walk in two sentences.",
        "improvement_plan": [
            "Add a detail about the walk.",
            "Record again and listen for that detail.",
        ],
    }
