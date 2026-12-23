/* ==========================================================================
   exercises.js  -  the exercise library. One exercise per line:
   Name | muscle | unlock stage | amount | unit (r = reps, s = seconds) | each side (1/0) | equipment | camera type | cue
   muscle: T thighs, G glutes, C abs and waist, A arms, U chest/back/shoulders, K cardio, W warm-up, S stretch
   unlock stage: 1-4 beginner, 5-7 intermediate, 8 advanced (from month 6)
   equipment: B none, D bottles/backpack/dumbbells, C chair/step, W wall, P pull-up bar
   camera type: see js/form.js. Empty = the camera only checks that you are in view.
   ========================================================================== */
"use strict";

const TAGS = {T:"Thighs",G:"Glutes",C:"Abs and waist",A:"Arms",U:"Chest, back, shoulders",K:"Cardio",W:"Warm-up",S:"Stretch"};
const EQUIP = {B:"No equipment",D:"Water bottles, backpack or dumbbells",C:"Chair or step",W:"Wall",P:"Pull-up bar"};

const RAW = `
Bodyweight Squat|T|1|12|r|0|B|squat|Feet shoulder-width, sit hips back, chest up.
Sit-to-Stand Squat|T|1|12|r|0|C|squat|Sit on a chair and stand up without using your hands.
Chair Squat to Tap|T|1|12|r|0|C|squat|Lightly tap the chair, then stand. Do not sit.
Supported Squat|T|1|12|r|0|C|squat|Hold a chair and squat as low as is comfortable.
Wall Squat Slide|T|1|10|r|0|W|squat|Back on the wall, slide down and back up.
Split Squat|T|1|8|r|1|B|lunge|Hold a long stance and lower straight down.
Wall Sit|T|1|30|s|0|W|wallsit|Back on the wall, knees bent, breathe.
Seated Leg Extension|T|1|15|r|1|C|kneeext|Sit tall, straighten one knee and squeeze.
Standing Knee Raise|T|1|12|r|1|B|kneeup|Lift the knee to hip height, stand tall.
Calf Raise|T|1|20|r|0|B||Rise slowly, lower slowly.
Reverse Lunge|T|2|8|r|1|B|lunge|Step back, back knee hovers above the floor.
Squat Hold|T|2|25|s|0|B|sqhold|Half squat, weight in your heels.
Step-up|T|2|10|r|1|C|kneeup|Sturdy step, drive through the heel.
Tempo Squat|T|2|10|r|0|B|squat|Three seconds down, one second up.
Heel-elevated Squat|T|2|12|r|0|B|squat|Heels on a thick book, stay upright.
Forward Lunge|T|2|8|r|1|B|lunge|Step forward and lower, then push back.
Lateral Lunge|T|2|8|r|1|B|sidelunge|Sit back over one leg, the other stays straight.
Side-lying Inner Thigh Lift|T|2|12|r|1|B||Top leg crosses in front, lift the bottom leg.
Pillow Squeeze Bridge|T|2|15|r|0|B|bridge|Pillow between your knees, squeeze and lift.
Squat Pulse|T|3|20|r|0|B|pulse|Stay low and pulse in small moves.
Pause Squat|T|3|12|r|0|B|squat|Hold 2 seconds at the bottom.
Walking Lunge|T|3|10|r|1|B|lunge|Long steps, stay tall.
Squat to Calf Raise|T|3|12|r|0|B|squat|Stand up and finish on your toes.
Chair Split Squat|T|3|8|r|1|C|lunge|Back foot on a chair, lower straight down.
Assisted Cossack Squat|T|3|8|r|1|C|sidelunge|Hold a chair, sit toward one leg.
Backpack Squat|T|3|12|r|0|D|squat|Hug a loaded backpack to your chest.
Squat and Side Kick|T|3|8|r|1|B|squat|Squat, stand, lift one leg to the side.
Lunge with Knee Drive|T|3|8|r|1|B|lunge|Reverse lunge, then drive the knee up.
Single-leg Calf Raise|T|3|12|r|1|W||Hold a wall for balance.
Squat to Reverse Lunge|T|4|10|r|0|B|squat|One squat, then a lunge on each side.
1.5 Rep Squat|T|4|10|r|0|B|squat|All the way down, half up, down, stand.
Curtsy Lunge|T|4|10|r|1|B|lunge|Step behind and across, hips square.
Lunge Pulse|T|4|15|r|1|B|pulse|Stay in the lunge and pulse.
Goblet Squat|T|4|12|r|0|D|squat|Hold a weight at your chest, sit between your hips.
Wall Sit with Calf Raise|T|4|30|s|0|W|wallsit|Sit on the wall and lift your heels.
Jump-free Squat Reach|T|4|15|r|0|B|squat|Squat, stand and reach up fast. No jump.
Lateral Squat Walk|T|4|40|s|0|B|sqhold|Stay low and step side to side.
Bulgarian Split Squat|T|5|8|r|1|C|lunge|Back foot on a chair, go slow.
Backpack Lunge|T|5|10|r|1|D|lunge|Loaded backpack on, step back.
Narrow Squat|T|5|15|r|0|B|squat|Feet close together, chest up.
Backpack Walking Lunge|T|6|12|r|1|D|lunge|Long, steady steps.
Skater Squat|T|6|6|r|1|B|lunge|One leg, back knee taps lightly behind.
Jump Squat|T|7|10|r|0|B|squat|Land softly. Skip if your knees complain.
Jumping Lunge|T|7|8|r|1|B|lunge|Switch legs in the air, land softly.
Sumo Squat|T|8|15|r|0|B|squat|Wide stance, toes out, knees follow toes.
Sumo Squat Pulse|T|8|20|r|0|B|pulse|Stay low in the wide squat and pulse.
Assisted Pistol Squat|T|8|5|r|1|C|squat|Hold a chair, one leg forward.
Glute Bridge|G|1|15|r|0|B|bridge|Push through heels, squeeze at the top.
Half Bridge Hold|G|1|20|s|0|B|bridgehold|Lift hips and hold.
Good Morning|G|1|12|r|0|B|hinge|Hinge hips back with a flat back.
Donkey Kick|G|1|12|r|1|B|floorkick|On all fours, press your heel to the ceiling.
Fire Hydrant|G|1|12|r|1|B||On all fours, lift the knee out to the side.
Clamshell|G|1|15|r|1|B||Feet together, open the top knee.
Standing Kickback|G|1|12|r|1|W|legapart|Hold a wall, kick straight back.
Standing Side Leg Raise|G|1|12|r|1|W|legapart|Lift the leg out to the side, toes forward.
Standing Hip Extension|G|1|12|r|1|W|legapart|Press one leg straight back, no arching.
Side-lying Leg Raise|G|1|12|r|1|B|legapart|Lift from the outer hip.
Glute Bridge March|G|2|10|r|1|B|bridgehold|Hold the bridge and lift one foot at a time.
Frog Pump|G|2|20|r|0|B|bridge|Soles together, thrust hips up.
Couch Hip Thrust|G|2|12|r|0|C|bridge|Shoulders on the couch, drive hips up.
Staggered Good Morning|G|2|10|r|1|B|hinge|One foot back, hinge over the front leg.
Bent-knee Kickback Pulse|G|2|20|r|1|B||Press the heel up and pulse.
Backpack Good Morning|G|2|12|r|0|D|hinge|Backpack hugged to chest, hinge.
Straight-leg Kickback|G|2|12|r|1|B|legapart|On all fours, lift a straight leg.
Standing Leg Circle|G|2|10|r|1|W||Small circles from the hip.
Single-leg Glute Bridge|G|3|10|r|1|B|bridge|Other foot lifted, hips level.
Marching Hip Thrust|G|3|10|r|1|C|bridgehold|Shoulders on couch, march slowly.
Backpack Glute Bridge|G|3|15|r|0|D|bridge|Backpack on your hips.
Backpack Deadlift|G|3|12|r|0|D|hinge|Flat back, stand up and squeeze.
Curtsy to Side Kick|G|3|8|r|1|B|legapart|Curtsy, stand, then lift to the side.
Fire Hydrant Pulse|G|3|20|r|1|B||Keep the knee up and pulse.
Glute Bridge Pulse|G|3|25|r|0|B|bridgehold|Stay high and pulse.
Single-leg Hip Thrust|G|4|8|r|1|C|bridge|Couch supported, one leg.
Kneeling Squat|G|4|15|r|0|B|hinge|Kneel, sit back, drive hips forward.
Romanian Deadlift|G|4|12|r|0|D|hinge|Soft knees, weights slide down your thighs.
Side Plank Clamshell|G|4|10|r|1|B||On your side plank, open the knee.
Donkey Kick Pulse|G|4|20|r|1|B||Heel high, small pulses.
Single-leg Romanian Deadlift|G|5|8|r|1|D|hinge|Hinge on one leg, hips square.
Elevated Glute Bridge|G|5|15|r|0|C|bridge|Feet on a chair, lift your hips.
Backpack Hip Thrust|G|5|15|r|0|D|bridge|Couch supported, backpack on hips.
Bridge Walkout|G|6|8|r|0|B||Walk your heels out and back.
Backpack Swing|G|6|15|r|0|D|hinge|Snap the hips to swing the bag.
Towel Hamstring Curl|G|6|10|r|0|B||Heels on a towel, slide out and in.
Single-leg Elevated Bridge|G|7|8|r|1|C|bridge|One heel on the chair.
Sumo Deadlift|G|8|15|r|0|D|hinge|Wide stance, flat back.
Frog Jumps Hinge|G|8|10|r|0|B|squat|Deep hinge and explode up, land softly.
Dead Bug|C|1|8|r|1|B|deadbug|Lower back pressed down, move slowly.
Bird-Dog|C|1|8|r|1|B||Reach long, hips level.
Crunch|C|1|12|r|0|B|crunch|Lift shoulders, chin off chest.
Heel Touch|C|1|16|r|0|B||Crunch side to side to reach each heel.
Plank|C|1|20|s|0|B|plank|Forearms down, squeeze belly and glutes.
Knee Plank|C|1|30|s|0|B|plank|Knees down, straight line to the head.
Standing Oblique Crunch|C|1|12|r|1|B||Knee to elbow, sideways.
Standing Cross Crunch|C|1|20|r|0|B|kneeup|Opposite elbow to knee.
Bent-knee Leg Lower|C|1|10|r|0|B||Lower bent legs slowly.
Reverse Crunch|C|2|10|r|0|B||Curl hips off the floor, no swinging.
Bicycle Crunch|C|2|20|r|0|B|kneeup|Slow, rotate through the ribs.
Toe Tap|C|2|16|r|0|B||Legs at tabletop, tap one toe down.
Side Plank|C|2|20|s|1|B||On your knee if needed.
Russian Twist|C|2|20|r|0|B||Rotate through the ribs, feet down if needed.
Plank Reach|C|2|8|r|1|B||Reach one arm without rocking.
Superman Hold|C|2|10|r|0|B||Lift chest and legs for 2 seconds.
Sit-up|C|2|10|r|0|B|situp|Curl up one bone at a time.
Plank Shoulder Tap|C|3|16|r|0|B||Feet wide, hips still.
Lying Leg Raise|C|3|10|r|0|B|legraise|Lower slowly, back pressed down.
Flutter Kick|C|3|30|s|0|B||Small fast kicks.
Lying Side Crunch|C|3|12|r|1|B||Crunch ribs toward hip.
Mountain Climber|C|3|30|s|0|B|kneeup|Hips low, drive knees in.
Plank Hip Dip|C|3|16|r|0|B||Rotate hips side to side.
Tucked Hollow Hold|C|3|20|s|0|B||Knees tucked, shoulders up.
Scissor Kick|C|4|30|s|0|B||Cross straight legs up and down.
Cross-body Mountain Climber|C|4|20|r|0|B|kneeup|Knee to the opposite elbow.
Butterfly Sit-up|C|4|12|r|0|B|situp|Soles together, sit up.
Plank Jack Step|C|4|20|r|0|B||In plank, step feet out and in.
Toe Reach Crunch|C|4|15|r|0|B||Legs up, reach for your toes.
Bear Plank Hold|C|4|25|s|0|B||Knees an inch off the floor.
Hollow Hold|C|5|20|s|0|B||Arms and legs long, back down.
V Tuck-up|C|5|10|r|0|B|situp|Knees to chest as you sit up.
Plank to Push-up|C|5|10|r|0|B|pushup|Forearms to hands and back.
Weighted Russian Twist|C|5|20|r|0|D||Hold a bottle and rotate.
V-up|C|6|8|r|0|B|legraise|Arms and legs meet in a V.
Long Plank|C|6|60|s|0|B|plank|Hold a straight line.
Plank Knee to Elbow|C|7|16|r|0|B|kneeup|Knee to the outside elbow.
Hanging Knee Raise|C|8|10|r|0|P|legraise|No swinging.
Wall Push-up|A|1|12|r|0|W|pushup|Hands on a wall, body straight.
Incline Push-up|A|1|10|r|0|C|pushup|Hands on a counter or sturdy chair.
Bottle Curl|A|1|12|r|0|D|curl|Elbows pinned to your sides.
Bottle Hammer Curl|A|1|12|r|0|D|curl|Palms face each other.
Bottle Overhead Press|A|1|12|r|0|D|press|Press up without arching your back.
Bottle Lateral Raise|A|1|12|r|0|D|raise|Lift to shoulder height.
Bottle Kickback|A|1|12|r|0|D|extend|Hinge forward, straighten the elbows.
Arm Pulses|A|1|30|s|0|B||Arms out, small fast pulses.
Arm Raise Hold|A|1|30|s|0|B||Hold arms at shoulder height.
Chair Dip|A|2|8|r|0|C|dip|Bend elbows straight back, shoulders down.
Knee Push-up|A|2|8|r|0|B|pushup|Straight line from knees to head.
Bottle Front Raise|A|2|12|r|0|D|raise|Lift to shoulder height, no swinging.
Alternating Bottle Curl|A|2|20|r|0|D|curl|One arm at a time.
Bottle Triceps Extension|A|2|12|r|0|D|extend|Lower behind your head, elbows narrow.
Bottle Arnold Press|A|2|10|r|0|D|press|Rotate palms as you press.
Shadow Boxing Punches|A|2|45|s|0|B|extend|Punch long and pull back fast.
Slow Negative Push-up|A|3|6|r|0|B|pushup|Lower for 4 seconds.
Tricep Push-up (knees)|A|3|8|r|0|B|pushup|Elbows brush your ribs.
Curl to Press|A|3|10|r|0|D|press|Curl, then press overhead.
Diamond Push-up (knees)|A|4|8|r|0|B|pushup|Hands form a diamond.
Slow Bottle Curl|A|4|10|r|0|D|curl|Four seconds down.
Floor Triceps Press-up|A|4|10|r|0|B||Lie on your side, press yourself up.
Bench Dip|A|5|12|r|0|C|dip|Straighter legs make it harder.
Close-grip Push-up|A|6|8|r|0|B|pushup|Full plank, elbows in.
Zottman Curl|A|6|10|r|0|D|curl|Up palms up, down palms down.
Diamond Push-up|A|8|6|r|0|B|pushup|Full plank diamond.
Backpack Row|U|1|12|r|0|D|row|Hinge forward, pull the bag to your ribs.
Prone Y Raise|U|1|10|r|0|B||Face down, lift arms in a Y.
Wall Angel|U|1|10|r|0|W|jacks|Back to wall, slide arms up and down.
Bottle Reverse Fly|U|1|12|r|0|D||Hinge forward, open your arms.
Wall Shoulder Tap|U|1|16|r|0|W||Lean on the wall, tap shoulders.
One-arm Backpack Row|U|2|10|r|1|D|row|Hand on a chair, pull to your hip.
Floor Bottle Press|U|2|12|r|0|D|press|Lie down and press straight up.
Bottle Floor Fly|U|2|12|r|0|D||Open wide, squeeze together.
Reverse Snow Angel|U|2|10|r|0|B||Face down, sweep your arms.
Bottle Upright Row|U|2|12|r|0|D||Elbows lead, pull to chest height.
Wide Push-up (knees)|U|3|8|r|0|B|pushup|Hands wider than shoulders.
Bent-over Bottle Row|U|3|12|r|0|D|row|Flat back, pull both to your ribs.
Down Dog Hold|U|3|25|s|0|B||Push the floor away, hips high.
Towel Pulldown|U|3|12|r|0|B|press|Pull a tight towel behind your head.
Push-up|U|4|6|r|0|B|pushup|Full plank, elbows at 45 degrees.
Incline Shoulder Tap|U|4|16|r|0|C||Hands on a chair, tap shoulders.
Table Row|U|4|8|r|0|C|row|Under a very sturdy table only.
Pike Push-up|U|5|8|r|0|B|pushup|Hips high, head toward the floor.
Renegade Row|U|6|8|r|1|D|row|Plank and row without twisting.
Decline Push-up|U|7|8|r|0|C|pushup|Feet on a chair.
Pull-up|U|8|4|r|0|P|row|Chest to the bar.
Feet-elevated Push-up|U|8|10|r|0|C|pushup|Body in a straight line.
March in Place|K|1|45|s|0|B|kneeup|Knees up, pump your arms.
Step Touch|K|1|40|s|0|B||Step side to side.
Step Jacks|K|1|40|s|0|B|jacks|Step out, arms overhead.
Side Steps with Punch|K|1|40|s|0|B|extend|Step and punch.
Low-impact Jacks|K|2|40|s|0|B|jacks|Step out instead of jumping.
Butt Kicks|K|2|30|s|0|B|kick|Heels toward your seat.
Skater Step|K|2|40|s|0|B||Side to side, no jump.
Fast Feet|K|2|30|s|0|B||Quick small steps.
Shadow Boxing|K|2|60|s|0|B|extend|Punch with a light bounce.
High Knees|K|3|30|s|0|B|kneeup|Knees to hip height.
Squat to Punch|K|3|30|s|0|B|squat|Squat, stand and punch twice.
Step-back Burpee|K|3|8|r|0|B|squat|Hands down, step back, step in, stand.
Speed Squat|K|3|30|s|0|B|squat|Quick half squats, good form.
Jumping Jacks|K|4|40|s|0|B|jacks|Land softly.
Skater Hop|K|4|30|s|0|B||Small jump side to side.
Standing Mountain Climber|K|4|40|s|0|B|kneeup|Drive knees as arms pull down.
Dance Cardio|K|4|180|s|0|B||Music on, keep moving.
Burpee|K|5|8|r|0|B|squat|Down, out, in, up.
Squat Thrust|K|5|10|r|0|B|squat|Jump feet back and in.
Invisible Jump Rope|K|5|45|s|0|B||Small light hops.
Power Jacks|K|6|30|s|0|B|jacks|Jack into a half squat.
Tuck Jump|K|8|8|r|0|B|kneeup|Knees up, land softly.
Easy March|W|1|40|s|0|B|kneeup|Gentle pace to wake up.
Arm Circles|W|1|30|s|0|B||Small to big, forward then back.
Cat-Cow|W|1|8|r|0|B||Move through your whole spine.
Shoulder Rolls|W|1|30|s|0|B||Slow circles.
Hip Circles|W|1|30|s|0|B||Hands on hips, big circles.
Torso Twist|W|1|30|s|0|B||Loose arms, turn side to side.
Leg Swings|W|1|10|r|1|W|legapart|Hold a wall, swing gently.
Ankle Circles|W|1|20|s|1|B||Both directions.
Overhead Reach|W|1|8|r|0|B|jacks|Arms up, reach tall.
Side Bend Reach|W|1|8|r|1|B||Reach over to one side.
Neck Rolls|W|1|20|s|0|B||Half circles, gently.
Knee Hugs|W|1|8|r|1|B|kneeup|Pull the knee to your chest.
Half Squat Reach|W|1|10|r|0|B|squat|Small squat, reach up.
Toe Touch Reach|W|1|8|r|0|B|hinge|Hinge down, roll up.
Wrist Circles|W|1|20|s|0|B||Loosen your wrists.
Heel Digs|W|1|30|s|0|B||Tap heels forward.
Arm Swings|W|1|30|s|0|B||Open and cross your arms.
Inchworm|W|2|5|r|0|B|hinge|Walk hands out to plank and back.
World's Greatest Stretch|W|2|4|r|1|B||Lunge, elbow to instep, reach up.
Hip Opener March|W|2|30|s|0|B|kneeup|Knee up and out.
Child's Pose|S|1|45|s|0|B||Sit back to your heels, arms long.
Hamstring Stretch|S|1|30|s|1|B||Leg up with a towel.
Figure-4 Stretch|S|1|30|s|1|B||Ankle over knee, pull the thigh in.
Quad Stretch|S|1|30|s|1|W||Heel toward your seat.
Hip Flexor Stretch|S|1|30|s|1|B||Half kneeling, tuck your pelvis.
Butterfly Stretch|S|1|45|s|0|B||Soles together, sit tall.
Cobra Stretch|S|1|30|s|0|B||Press up gently.
Supine Spinal Twist|S|1|30|s|1|B||Knees drop to one side.
Seated Forward Fold|S|1|45|s|0|B||Bend knees as much as needed.
Happy Baby|S|1|40|s|0|B||On your back, hold your feet.
Thread the Needle|S|1|30|s|1|B||Slide one arm under your chest.
Triceps Stretch|S|1|20|s|1|B||Elbow overhead.
Chest Doorway Stretch|S|1|30|s|0|B||Turn gently away from the frame.
Lat Stretch|S|1|30|s|1|B||Hold a door frame and sit back.
Legs Up the Wall|S|1|90|s|0|W||Relax and breathe.
Knees to Chest|S|1|40|s|0|B||Hug both knees.
Box Breathing|S|1|60|s|0|B||In 4, hold 4, out 4, hold 4.
Calf Stretch|S|1|30|s|1|W||Back heel down.
Cross-body Shoulder Stretch|S|1|20|s|1|B||Pull the arm across.
Neck Side Stretch|S|1|20|s|1|B||Ear toward shoulder.
`;

const EX = {};
RAW.trim().split("\n").forEach(l => {
  const [n, t, u, amt, unit, each, eq, c, tip] = l.split("|");
  EX[n] = { n, t, u: +u, amt: +amt, unit, each: +each, eq, c, tip };
});
const levelOf = u => u <= 4 ? 1 : u <= 7 ? 2 : 3;
const LEVELS = { 1: "Beginner", 2: "Intermediate", 3: "Advanced" };
