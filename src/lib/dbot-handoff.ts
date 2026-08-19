import { OpportunityCandidate, DBotExecutionPlan } from '../types/sentinel';
import { CONTRACT_SPECS, DEFAULT_CONFIG } from './constants';

export class DBotHandoffEngine {
  /**
   * Generates a complete, synchronized DBot Execution Plan and copyable XML block
   */
  public static generatePlan(candidate: OpportunityCandidate, stake: number = DEFAULT_CONFIG.defaultStake): DBotExecutionPlan {
    const spec = CONTRACT_SPECS[candidate.contract];
    const contractCode = spec.direction === 'OVER' ? 'DIGITOVER' : 'DIGITUNDER';
    const entryDigit = candidate.selectedEntryDigit !== null ? candidate.selectedEntryDigit : 0;
    const targetProfit = parseFloat((stake * 2.0).toFixed(2));
    const stopLoss = parseFloat((stake * 3.0).toFixed(2));

    const jsonConfig = JSON.stringify({
      strategyName: `ApexSentinel_${candidate.market}_${candidate.contract}`,
      symbol: candidate.market,
      contractType: contractCode,
      predictionBarrier: candidate.barrier,
      entryDigitTrigger: entryDigit,
      touchRule: candidate.entryTrigger.preferredTouch,
      triggerState: candidate.entryTrigger.triggerState,
      stake,
      targetProfit,
      stopLoss,
      validUntilEpoch: candidate.validUntil,
      generatedAt: new Date(candidate.timestamp).toISOString(),
    }, null, 2);

    const xmlSnippet = `<!-- APEX SENTINEL DBOT BLOCK (100% SYNCHRONIZED) -->
<xml xmlns="http://www.w3.org/1999/xhtml">
  <block type="trade_definition" id="apex_sentinel_def" deletable="false">
    <statement name="SUBMARKET">
      <block type="market" id="market_block">
        <field name="MARKET_LIST">synthetic_index</field>
        <field name="SUBMARKET_LIST">random_index</field>
        <field name="SYMBOL_LIST">${candidate.market}</field>
      </block>
    </statement>
    <statement name="INITIALIZATION">
      <block type="variables_set">
        <field name="VAR">stake</field>
        <value name="VALUE">
          <block type="math_number"><field name="NUM">${stake}</field></block>
        </value>
      </block>
    </statement>
    <statement name="TRADE_OPTIONS">
      <block type="trade_definition_market">
        <field name="DURATIONTYPE_LIST">t</field>
        <field name="CURRENCY_LIST">USD</field>
        <field name="BARRIEROFFSETTYPE_LIST">+</field>
        <value name="DURATION">
          <block type="math_number"><field name="NUM">1</field></block>
        </value>
        <value name="AMOUNT">
          <block type="math_number"><field name="NUM">${stake}</field></block>
        </value>
        <value name="PREDICTION">
          <block type="math_number"><field name="NUM">${candidate.barrier}</field></block>
        </value>
      </block>
    </statement>
    <!-- ENTRY TRIGGER: Wait for Digit ${entryDigit} (${candidate.entryTrigger.preferredTouch}) -->
    <statement name="DURING_PURCHASE">
      <block type="controls_if">
        <value name="IF0">
          <block type="logic_compare">
            <field name="OP">EQ</field>
            <value name="A"><block type="last_digit"></block></value>
            <value name="B"><block type="math_number"><field name="NUM">${entryDigit}</field></block></value>
          </block>
        </value>
        <statement name="DO0">
          <block type="purchase">
            <field name="PURCHASE_LIST">${contractCode}</field>
          </block>
        </statement>
      </block>
    </statement>
  </block>
</xml>`;

    return {
      market: candidate.market,
      marketDisplayName: candidate.marketDisplayName,
      contractType: candidate.contract.replace('_', ' '),
      contractCode,
      predictionBarrier: candidate.barrier,
      entryDigit,
      triggerInstruction: candidate.entryTrigger.instruction,
      touchRule: candidate.entryTrigger.preferredTouch,
      recommendedStake: stake,
      targetProfit,
      stopLoss,
      validitySeconds: candidate.validityWindowSeconds,
      validUntilTimestamp: candidate.validUntil,
      xmlSnippet,
      jsonConfig,
    };
  }
}
