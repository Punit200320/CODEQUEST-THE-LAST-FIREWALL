-- CodeQuest seed data: levels + achievements.

INSERT INTO levels (code, name, order_index, zone) VALUES
    ('CH1', 'The Silent Campus',      1, 'campus'),
    ('CH2', 'Beneath the Campus',     2, 'lab'),
    ('CH3', 'The Machine Graveyard',  3, 'factory'),
    ('CH4', 'Inside the AI Mind',     4, 'digital'),
    ('CH5', 'The Last Firewall',      5, 'arena'),
    ('CH6', 'The Puppet Master',      6, 'campus'),
    ('CH7', 'The Final Protocol',     7, 'arena');

INSERT INTO achievements (code, title, description) VALUES
    ('FIRST_BLOOD', 'First Blood', 'Defeat your first enemy.'),
    ('MEMORY_HUNTER', 'Memory Hunter', 'Collect all five memory fragments.'),
    ('NEXUS_SLAYER', 'NEXUS Slayer', 'Defeat NEXUS.'),
    ('TRUE_HERO', 'True Hero', 'Restore NEXUS and rescue Aarav.'),
    ('CONTROLLER', 'The Controller', 'Take control of NEXUS.'),
    ('ESCAPIST', 'Escapist', 'Complete the Destroy mission escape.'),
    ('COMPLETIONIST', 'Completionist', 'Complete the full story.');
