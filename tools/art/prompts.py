"""Prompts for the painted Bunny Sip art. Run batch.py to (re)generate everything into a raw folder."""

STYLE = (
    "Children's picture-book illustration, soft gouache and watercolour with subtle paper grain, "
    'clean warm dark plum outline (#3B2F3A) of even weight, gentle soft shading, pastel palette, premium cute mobile game art.'
)
ITEM = ' Single isolated item, front view, centred, generous margin, transparent background, no character, no text, no ground, no shadow.'
SCENE = (
    ' Wide calm backdrop for a cute game, no characters, no animals, no text. Soft and slightly hazy so a character in front stays readable. '
    'The lower third is an open, simple, flat ground area in the centre, with details only at the sides and in the far background.'
)

ITEMS = {
    'scarf': 'A cozy knitted coral and cream striped scarf, wrapped in a loop as if worn around a neck (the neck itself invisible, the loop is a wide curved band), one fringed end hanging down at the front.',
    'bow': 'A small glossy pastel pink satin bow with two loops and two short tails.',
    'sunhat': 'A wide brim straw sun hat with a mint green ribbon, seen from the front and slightly above.',
    'headphones': 'Pastel lilac over ear headphones seen from the front, a tall round headband arch with a cushion cup at each lower end, wide apart.',
    'flower': 'A single small pink cosmos flower with a yellow centre and one tiny leaf.',
    'glasses': 'Round thin gold rimmed reading glasses, front view, clear lenses with a soft white glint.',
    'crown': 'A small golden crown with three rounded points and tiny pink and blue gems.',
    'cape': 'A flowing red hero cape seen from the front as if worn: a wide trapezoid of fabric with a small gold clasp at the top centre, the cape spreading out widely at the bottom, soft folds.',
    'bandana': 'A blue bandana with tiny white polka dots, folded as a triangle as if tied around a neck, the knot at the top, the point facing down.',
    'beret': 'A soft red french beret, tilted, with a tiny stalk on top.',
    'party-hat': 'A cone shaped party hat with pastel pink and mint stripes, golden dots and a fluffy white pompom on the tip.',
    'sunglasses': 'Heart shaped pink sunglasses with dark tinted lenses and a white glint, front view.',
    'rain-hat': "A yellow rain sou'wester hat, front view, the brim longer at the back.",
    'flower-crown': 'A flower crown wreath seen from the front as a gentle arc: small pink roses, daisies, blue forget me nots and green leaves.',
    'snorkel': 'A cute diving mask with a turquoise rim and clear glass, and an orange snorkel tube rising up on the right side, front view.',
    'unicorn': 'A magical unicorn headband: a golden spiral horn in the centre with a small pastel rainbow mane tuft and two tiny flowers at its base.',
    'wizard': 'A tall purple wizard hat with golden stars and a crescent moon, slightly bent tip, wide brim, front view.',
    'astronaut': 'A round transparent glass space helmet bubble, front view, mostly see through with soft white highlights and reflections only, a white and grey rim collar at the bottom with a small blue light. The inside of the glass must be empty and transparent.',
    'wings': 'A pair of small fluffy white angel wings with soft pastel pink and gold tips, spread symmetrically left and right, front view, a gap in the middle between them.',
}

COMPANIONS = {
    'bird': 'A tiny round fluffy bluebird with a cream belly, small orange beak and rosy cheek, perched, side view facing left, wings folded.',
    'butterfly': 'A small cute butterfly with pastel peach and lilac wings spread wide, seen from the front, tiny body and curly antennae.',
    'bee': 'A tiny round fluffy bumblebee with soft yellow and brown stripes, small translucent wings, three quarter view facing left, happy little face.',
    'chick': 'A tiny round fluffy yellow chick, standing, three quarter view facing left, small orange beak and feet, rosy cheek, happy.',
}

SPRITES = {
    'raindrop': 'A single glossy light blue raindrop, teardrop shape, with a white glint.',
    'snowflake': 'A single soft white snowflake with six rounded arms and a pale blue outline.',
    'petal': 'A single soft pink cherry blossom petal, slightly curled, with a notch at the tip.',
    'sun': 'A friendly warm yellow sun with soft rounded rays and a gentle glow, no face.',
    'cloud': 'A soft fluffy pale grey blue rain cloud, wide and puffy.',
}

SCENES = {
    'meadow': 'A sunny spring meadow: pastel blue sky with soft clouds, rolling green hills far away, small flowers and tufts of grass at the sides.',
    'beach': 'A calm sunny beach: pastel sky, turquoise sea on the horizon, soft sand in front, a few shells and a little palm at one side.',
    'forest': 'A cozy enchanted forest clearing: soft green trees and ferns at the sides, mushrooms, dappled warm light, mossy ground.',
    'snow': 'A gentle snowy winter landscape: pale sky, snow covered hills and small pine trees at the sides, smooth snow ground.',
    'night': 'A dreamy night sky over a quiet hill: deep blue and violet sky with many little stars, a big soft crescent moon, dark blue grass.',
}
