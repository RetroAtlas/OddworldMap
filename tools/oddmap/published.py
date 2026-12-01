"""What the SPU's published description prints of its reverb, word for word,
kept apart from what reads it so that a check or a test can hold a reading to
it: the names of the reverb's registers by their addresses and its example
of a preset called Studio Large."""
import collections

Example = collections.namedtuple("Example", "registers size")

# the reverb's 32 registers by their addresses, under the description's names
REGISTERS = {
    0x1F801DC0: "dAPF1", 0x1F801DC2: "dAPF2", 0x1F801DC4: "vIIR", 0x1F801DC6: "vCOMB1", 0x1F801DC8: "vCOMB2",
    0x1F801DCA: "vCOMB3", 0x1F801DCC: "vCOMB4", 0x1F801DCE: "vWALL", 0x1F801DD0: "vAPF1", 0x1F801DD2: "vAPF2",
    0x1F801DD4: "mLSAME", 0x1F801DD6: "mRSAME", 0x1F801DD8: "mLCOMB1", 0x1F801DDA: "mRCOMB1", 0x1F801DDC: "mLCOMB2",
    0x1F801DDE: "mRCOMB2", 0x1F801DE0: "dLSAME", 0x1F801DE2: "dRSAME", 0x1F801DE4: "mLDIFF", 0x1F801DE6: "mRDIFF",
    0x1F801DE8: "mLCOMB3", 0x1F801DEA: "mRCOMB3", 0x1F801DEC: "mLCOMB4", 0x1F801DEE: "mRCOMB4", 0x1F801DF0: "dLDIFF",
    0x1F801DF2: "dRDIFF", 0x1F801DF4: "mLAPF1", 0x1F801DF6: "mRAPF1", 0x1F801DF8: "mLAPF2", 0x1F801DFA: "mRAPF2",
    0x1F801DFC: "vLIN", 0x1F801DFE: "vRIN",
}
# the example's words of the 32 registers from 0x1F801DC0 and the bytes of its work area
STUDIO_LARGE = Example((
    0x00E3, 0x00A9, 0x6F60, 0x4FA8, 0xBCE0, 0x4510, 0xBEF0, 0xA680,
    0x5680, 0x52C0, 0x0DFB, 0x0B58, 0x0D09, 0x0A3C, 0x0BD9, 0x0973,
    0x0B59, 0x08DA, 0x08D9, 0x05E9, 0x07EC, 0x04B0, 0x06EF, 0x03D2,
    0x05EA, 0x031D, 0x031C, 0x0238, 0x0154, 0x00AA, 0x8000, 0x8000), 0x6FE0)
