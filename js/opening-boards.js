// Fixed cells teach one decision at a time. The level config still owns pace and rewards.
// A dot is open space. A star is a one-hit brick carrying a wide-paddle gift.
export const openingBoards = {
    1: {
        tip: 'Catch the gold leaf for a wider paddle.',
        rows: ['..ssss..', '.ssssss.', 'ss.ss.ss', '.ss*s.s.']
    },
    2: {
        tip: 'Aim through the gaps. A number shows hits remaining.',
        rows: ['ssssssss', 'sms..sms', 'ss.ss.ss', '.m.ss.m.', 'ss....ss']
    },
    3: {
        tip: 'Use the paddle edges to reach the side gifts.',
        rows: ['.sssssss.', 'ssm...mss', 's..sss..s', '.sm.s.ms.', '.*.sss.*.']
    }
};
