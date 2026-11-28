import { Example } from "@floot/examples";
import { ScoreCard } from "./ScoreCard";

export default function Showcase() {
  return (
    <>
      <h1>ScoreCard</h1>
      <p>The competitor result: overall score in a hairline ring, the four-part breakdown, the weakest part in seal red.</p>
      <Example title="Scored run" fullBleed>
        <ScoreCard
          score={84}
          breakdown={{ balance: 91, timing: 88, extension: 69, guard: 86 }}
          weakest="extension"
          segments={[
            { segment: "Right forearm", degrees: 22 },
            { segment: "Right upper arm", degrees: 17 },
            { segment: "Torso", degrees: 9 },
          ]}
          previous={78}
          best={86}
        />
      </Example>
      <Example title="First run">
        <ScoreCard score={66} breakdown={{ balance: 70, timing: 58, extension: 74, guard: 61 }} weakest="timing" segments={[]} />
      </Example>
    </>
  );
}
