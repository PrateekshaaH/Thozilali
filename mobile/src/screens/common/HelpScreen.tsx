import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  ActivityIndicator,
  Animated,
  RefreshControl,
  Modal,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '../../theme';
import { Card } from '../../components/Card';
import { Button } from '../../components/Button';
import { StatusBadge } from '../../components/StatusBadge';
import { EmptyState } from '../../components/EmptyState';
import { api, ApiError } from '../../api';
import { useToast } from '../../context/ToastContext';
import { HelpScreenProps } from '../../navigation/types';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  suggest_human?: boolean;
  timestamp: string;
}

interface SupportTicket {
  id: string;
  user_id: string;
  subject: string;
  message: string;
  status: string;
  admin_reply?: string | null;
  created_at: string;
  updated_at: string;
}

const FAQ_TOPICS = [
  { label: 'Cancel booking', query: 'Can I cancel a booking? How do I cancel?' },
  { label: 'Payment', query: 'How does payment work?' },
  { label: 'Report a worker', query: 'What should I do if I have a problem with a worker or service quality?' },
  { label: 'My profile', query: 'How do I create and manage a provider profile?' },
  { label: 'Login problems', query: 'I am not receiving my login OTP or having login issues. What should I do?' },
];

const QUICK_REPLIES = [
  'Talk to a human',
  'How does pricing work?',
  'What do booking statuses mean?',
  'Why are contact numbers hidden?',
];

export const HelpScreen: React.FC<HelpScreenProps> = ({ navigation }) => {
  const { showSuccess, showError } = useToast();
  const [activeTab, setActiveTab] = useState<'chat' | 'tickets'>('chat');

  // Chat State
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome-1',
      role: 'assistant',
      content:
        'Hello! I am your Thozhilali help assistant. How can I help you today? Select a topic below or type your question.',
      suggest_human: false,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const scrollViewRef = useRef<ScrollView>(null);

  // Animated typing indicator
  const dotAnimation = useRef(new Animated.Value(0)).current;

  // Tickets State
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loadingTickets, setLoadingTickets] = useState(false);
  const [refreshingTickets, setRefreshingTickets] = useState(false);

  // Ticket Form Modal State
  const [showTicketModal, setShowTicketModal] = useState(false);
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');
  const [submittingTicket, setSubmittingTicket] = useState(false);

  // Start typing indicator pulse animation
  useEffect(() => {
    if (isSending) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(dotAnimation, {
            toValue: 1,
            duration: 500,
            useNativeDriver: true,
          }),
          Animated.timing(dotAnimation, {
            toValue: 0,
            duration: 500,
            useNativeDriver: true,
          }),
        ])
      ).start();
    } else {
      dotAnimation.setValue(0);
    }
  }, [isSending, dotAnimation]);

  // Scroll to bottom on new messages
  useEffect(() => {
    if (activeTab === 'chat') {
      setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [messages, isSending, activeTab]);

  // Fetch Tickets
  const fetchTickets = useCallback(async () => {
    try {
      setLoadingTickets(true);
      const data = await api.get<SupportTicket[]>('/support/tickets/mine');
      setTickets(data || []);
    } catch (err: any) {
      // Don't alert if user simply hasn't created tickets yet
    } finally {
      setLoadingTickets(false);
    }
  }, []);

  useEffect(() => {
    fetchTickets();
  }, [fetchTickets]);

  const onRefreshTickets = async () => {
    setRefreshingTickets(true);
    await fetchTickets();
    setRefreshingTickets(false);
  };

  // Send message
  const handleSendMessage = async (textToSend?: string) => {
    const raw = textToSend !== undefined ? textToSend : inputText;
    const trimmed = raw.trim();
    if (!trimmed || isSending) return;

    if (trimmed.length > 1000) {
      showError('Message is too long (maximum 1,000 characters).');
      return;
    }

    if (textToSend === undefined) {
      setInputText('');
    }

    // Special trigger for "Talk to a human"
    if (trimmed.toLowerCase() === 'talk to a human') {
      setShowTicketModal(true);
      return;
    }

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const newHistory = [...messages, userMsg];
    setMessages(newHistory);
    setIsSending(true);

    try {
      // API expects { messages: [{ role, content }, ...] } (max 10 kept on backend)
      const payloadMessages = newHistory
        .filter((m) => m.role === 'user' || m.role === 'assistant')
        .slice(-10)
        .map((m) => ({ role: m.role, content: m.content }));

      const res = await api.post<{ reply: string; suggest_human: boolean }>('/support/chat', {
        messages: payloadMessages,
      });

      const assistantMsg: ChatMessage = {
        id: `assistant-${Date.now()}`,
        role: 'assistant',
        content: res.reply,
        suggest_human: res.suggest_human,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: any) {
      let errorReply = 'Sorry, we encountered a network issue. Please check your connection and try again.';
      if (err instanceof ApiError && err.status === 429) {
        errorReply =
          'You have reached the chat limit of 20 messages per hour. Please tap "Talk to a human" below to submit a support ticket or try again later.';
      } else if (err.message) {
        errorReply = err.message;
      }

      const errorMsg: ChatMessage = {
        id: `error-${Date.now()}`,
        role: 'assistant',
        content: errorReply,
        suggest_human: true,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsSending(false);
    }
  };

  // Submit Ticket
  const handleSubmitTicket = async () => {
    const sub = ticketSubject.trim();
    const msg = ticketMessage.trim();

    if (!sub) {
      showError('Please enter a ticket subject.');
      return;
    }
    if (!msg) {
      showError('Please describe your issue or question.');
      return;
    }
    if (msg.length > 1000) {
      showError('Ticket description exceeds 1,000 characters.');
      return;
    }

    setSubmittingTicket(true);
    try {
      const created = await api.post<SupportTicket>('/support/tickets', {
        subject: sub,
        message: msg,
      });

      showSuccess('Support ticket submitted successfully!');
      setShowTicketModal(false);
      setTicketSubject('');
      setTicketMessage('');

      // Add to tickets list
      setTickets((prev) => [created, ...prev]);

      // Inform in chat
      const confirmMsg: ChatMessage = {
        id: `ticket-confirm-${Date.now()}`,
        role: 'assistant',
        content: `Your support ticket #${created.id.substring(0, 8)} has been opened. Our team will review and reply under the "My Tickets" tab.`,
        suggest_human: false,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, confirmMsg]);
    } catch (err: any) {
      showError(err.message || 'Failed to submit ticket. Please try again.');
    } finally {
      setSubmittingTicket(false);
    }
  };

  const formatDate = (isoStr: string) => {
    try {
      const d = new Date(isoStr);
      return d.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
    } catch {
      return isoStr;
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.webWrapper}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backButton}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons name="arrow-back" size={24} color={theme.colors.primary} />
          </TouchableOpacity>
          <View style={styles.headerTitleContainer}>
            <View style={styles.headerTitleRow}>
              <Image
                source={require('../../../assets/brand/png/thozilali-mark-burgundy.png')}
                style={styles.headerMark}
                resizeMode="contain"
                accessibilityLabel="Thozilali"
              />
              <Text style={styles.headerTitle}>Help & Support</Text>
            </View>
            <Text style={styles.headerSubtitle}>AI Assistant & Customer Desk</Text>
          </View>
          <TouchableOpacity
            onPress={() => setShowTicketModal(true)}
            style={styles.headerTicketBtn}
          >
            <Ionicons name="create-outline" size={20} color={theme.colors.primary} />
          </TouchableOpacity>
        </View>

        {/* Security / Privacy Warning Banner */}
        <View style={styles.safetyBanner}>
          <Ionicons name="shield-checkmark" size={16} color={theme.colors.primary} style={{ marginRight: 6 }} />
          <Text style={styles.safetyBannerText}>
            For your safety, please don't share phone numbers, passwords or OTPs here.
          </Text>
        </View>

        {/* Segmented Tab Switcher */}
        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'chat' && styles.tabButtonActive]}
            onPress={() => setActiveTab('chat')}
          >
            <Ionicons
              name={activeTab === 'chat' ? 'chatbubble-ellipses' : 'chatbubble-ellipses-outline'}
              size={16}
              color={activeTab === 'chat' ? '#FFFFFF' : theme.colors.textSecondary}
              style={{ marginRight: 6 }}
            />
            <Text style={[styles.tabButtonText, activeTab === 'chat' && styles.tabButtonTextActive]}>
              Help Chat & FAQs
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'tickets' && styles.tabButtonActive]}
            onPress={() => setActiveTab('tickets')}
          >
            <Ionicons
              name={activeTab === 'tickets' ? 'receipt' : 'receipt-outline'}
              size={16}
              color={activeTab === 'tickets' ? '#FFFFFF' : theme.colors.textSecondary}
              style={{ marginRight: 6 }}
            />
            <Text style={[styles.tabButtonText, activeTab === 'tickets' && styles.tabButtonTextActive]}>
              My Tickets {tickets.length > 0 ? `(${tickets.length})` : ''}
            </Text>
          </TouchableOpacity>
        </View>

        {/* ==================================================== */}
        {/* TAB 1: CHAT VIEW & FAQ CHIPS */}
        {/* ==================================================== */}
        {activeTab === 'chat' ? (
          <KeyboardAvoidingView
            style={styles.chatContainer}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
          >
            {/* Tappable FAQ Topics Header */}
            <View style={styles.faqSection}>
              <Text style={styles.faqSectionLabel}>Common Topics:</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.faqChipsRow}
              >
                {FAQ_TOPICS.map((topic, idx) => (
                  <TouchableOpacity
                    key={idx}
                    style={styles.faqChip}
                    onPress={() => handleSendMessage(topic.query)}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="help-circle-outline" size={14} color={theme.colors.primary} style={{ marginRight: 4 }} />
                    <Text style={styles.faqChipText}>{topic.label}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            {/* Chat Messages List */}
            <ScrollView
              ref={scrollViewRef}
              style={styles.messagesList}
              contentContainerStyle={styles.messagesContainer}
              keyboardShouldPersistTaps="handled"
            >
              {messages.map((item) => {
                const isUser = item.role === 'user';
                return (
                  <View
                    key={item.id}
                    style={[
                      styles.messageRow,
                      isUser ? styles.messageRowUser : styles.messageRowAssistant,
                    ]}
                  >
                    {!isUser && (
                      <View style={styles.assistantAvatar}>
                        <Ionicons name="chatbubbles" size={14} color="#FFFFFF" />
                      </View>
                    )}

                    <View style={styles.messageBubbleWrapper}>
                      <View
                        style={[
                          styles.messageBubble,
                          isUser ? styles.userBubble : styles.assistantBubble,
                        ]}
                      >
                        <Text
                          style={[
                            styles.messageText,
                            isUser ? styles.userMessageText : styles.assistantMessageText,
                          ]}
                        >
                          {item.content}
                        </Text>
                      </View>

                      {/* Suggest Human Ticket Prompt */}
                      {item.suggest_human && (
                        <View style={styles.suggestHumanCard}>
                          <View style={styles.suggestHumanHeader}>
                            <Ionicons name="headset-outline" size={16} color={theme.colors.primary} />
                            <Text style={styles.suggestHumanTitle}>Need human support?</Text>
                          </View>
                          <Text style={styles.suggestHumanDesc}>
                            Our customer team can inspect your booking or safety report directly.
                          </Text>
                          <TouchableOpacity
                            style={styles.talkToHumanBtn}
                            onPress={() => setShowTicketModal(true)}
                          >
                            <Ionicons name="paper-plane-outline" size={14} color="#FFFFFF" style={{ marginRight: 6 }} />
                            <Text style={styles.talkToHumanBtnText}>Talk to a human / Open Ticket</Text>
                          </TouchableOpacity>
                        </View>
                      )}

                      <Text
                        style={[
                          styles.messageTimestamp,
                          isUser ? styles.userTimestamp : styles.assistantTimestamp,
                        ]}
                      >
                        {item.timestamp}
                      </Text>
                    </View>
                  </View>
                );
              })}

              {/* Typing indicator */}
              {isSending && (
                <View style={[styles.messageRow, styles.messageRowAssistant]}>
                  <View style={styles.assistantAvatar}>
                    <Ionicons name="chatbubbles" size={14} color="#FFFFFF" />
                  </View>
                  <View style={[styles.messageBubble, styles.assistantBubble, styles.typingBubble]}>
                    <ActivityIndicator size="small" color={theme.colors.primary} style={{ marginRight: 8 }} />
                    <Text style={styles.typingText}>Help assistant is typing...</Text>
                  </View>
                </View>
              )}
            </ScrollView>

            {/* Quick-Reply Chips */}
            <View style={styles.quickRepliesContainer}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.quickRepliesScroll}
              >
                {QUICK_REPLIES.map((reply, index) => (
                  <TouchableOpacity
                    key={index}
                    style={styles.quickReplyChip}
                    onPress={() => handleSendMessage(reply)}
                    disabled={isSending}
                  >
                    <Text style={styles.quickReplyText}>{reply}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>

            {/* Text Input Footer */}
            <View style={styles.inputBar}>
              <TextInput
                style={styles.textInput}
                placeholder="Ask a question (max 1000 chars)..."
                placeholderTextColor={theme.colors.textMuted}
                value={inputText}
                onChangeText={setInputText}
                maxLength={1000}
                multiline
                returnKeyType="default"
              />
              <TouchableOpacity
                style={[
                  styles.sendButton,
                  (!inputText.trim() || isSending) && styles.sendButtonDisabled,
                ]}
                onPress={() => handleSendMessage()}
                disabled={!inputText.trim() || isSending}
              >
                {isSending ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Ionicons name="send" size={18} color="#FFFFFF" />
                )}
              </TouchableOpacity>
            </View>
          </KeyboardAvoidingView>
        ) : (
          /* ==================================================== */
          /* TAB 2: MY TICKETS LIST */
          /* ==================================================== */
          <ScrollView
            style={styles.ticketsScrollView}
            contentContainerStyle={styles.ticketsContentContainer}
            refreshControl={
              <RefreshControl
                refreshing={refreshingTickets}
                onRefresh={onRefreshTickets}
                tintColor={theme.colors.primary}
                colors={[theme.colors.primary]}
              />
            }
          >
            <View style={styles.ticketsTopBar}>
              <Text style={styles.ticketsSectionTitle}>Your Support Requests</Text>
              <TouchableOpacity
                style={styles.newTicketHeaderBtn}
                onPress={() => setShowTicketModal(true)}
              >
                <Ionicons name="add-circle" size={18} color={theme.colors.primary} style={{ marginRight: 4 }} />
                <Text style={styles.newTicketHeaderBtnText}>New Ticket</Text>
              </TouchableOpacity>
            </View>

            {loadingTickets && tickets.length === 0 ? (
              <View style={styles.loadingWrapper}>
                <ActivityIndicator size="large" color={theme.colors.primary} />
                <Text style={styles.loadingText}>Loading your tickets...</Text>
              </View>
            ) : tickets.length === 0 ? (
              <EmptyState
                icon="chatbubbles-outline"
                title="No support tickets yet"
                description="If you have an issue that couldn't be answered by our FAQ, submit a ticket and our support team will help you."
                actionTitle="Open a Ticket"
                onAction={() => setShowTicketModal(true)}
              />
            ) : (
              tickets.map((t) => (
                <Card key={t.id} style={styles.ticketCard}>
                  <View style={styles.ticketCardHeader}>
                    <View style={styles.ticketTitleWrapper}>
                      <Text style={styles.ticketSubject}>{t.subject}</Text>
                      <Text style={styles.ticketDate}>Opened on {formatDate(t.created_at)}</Text>
                    </View>
                    <StatusBadge status={t.status} />
                  </View>

                  <View style={styles.ticketMessageContainer}>
                    <Text style={styles.ticketMessageLabel}>Your Query:</Text>
                    <Text style={styles.ticketMessageText}>{t.message}</Text>
                  </View>

                  {/* Admin Reply Section */}
                  {t.admin_reply ? (
                    <View style={styles.adminReplyBox}>
                      <View style={styles.adminReplyHeader}>
                        <Ionicons name="shield-checkmark" size={16} color={theme.colors.primary} style={{ marginRight: 6 }} />
                        <Text style={styles.adminReplyTitle}>Admin Response</Text>
                        <Text style={styles.adminReplyDate}>{formatDate(t.updated_at)}</Text>
                      </View>
                      <Text style={styles.adminReplyText}>{t.admin_reply}</Text>
                    </View>
                  ) : (
                    <View style={styles.pendingReplyBox}>
                      <Ionicons name="time-outline" size={14} color={theme.colors.warning} style={{ marginRight: 6 }} />
                      <Text style={styles.pendingReplyText}>Awaiting reply from our support team</Text>
                    </View>
                  )}
                </Card>
              ))
            )}
          </ScrollView>
        )}

        {/* ==================================================== */}
        {/* TICKET CREATION MODAL */}
        {/* ==================================================== */}
        <Modal
          visible={showTicketModal}
          animationType="slide"
          transparent
          onRequestClose={() => setShowTicketModal(false)}
        >
          <KeyboardAvoidingView
            style={styles.modalOverlay}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <View>
                  <Text style={styles.modalTitle}>Talk to a Human</Text>
                  <Text style={styles.modalSubtitle}>Submit a ticket to the Thozhilali Support Desk</Text>
                </View>
                <TouchableOpacity
                  onPress={() => setShowTicketModal(false)}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Ionicons name="close-circle-outline" size={26} color={theme.colors.textMuted} />
                </TouchableOpacity>
              </View>

              <View style={styles.modalForm}>
                <Text style={styles.formLabel}>Subject</Text>
                <TextInput
                  style={styles.modalInput}
                  placeholder="e.g., Issue with booking, quality problem, account"
                  placeholderTextColor={theme.colors.textMuted}
                  value={ticketSubject}
                  onChangeText={setTicketSubject}
                  maxLength={200}
                />

                <View style={styles.formLabelRow}>
                  <Text style={styles.formLabel}>Message</Text>
                  <Text style={styles.charCount}>{ticketMessage.length}/1000</Text>
                </View>
                <TextInput
                  style={styles.modalTextarea}
                  placeholder="Describe what happened clearly so we can assist you quickly..."
                  placeholderTextColor={theme.colors.textMuted}
                  value={ticketMessage}
                  onChangeText={setTicketMessage}
                  maxLength={1000}
                  multiline
                  numberOfLines={5}
                />

                <View style={styles.modalButtonsRow}>
                  <Button
                    title="Cancel"
                    variant="outline"
                    onPress={() => setShowTicketModal(false)}
                    style={styles.modalCancelBtn}
                  />
                  <Button
                    title={submittingTicket ? 'Submitting...' : 'Send Ticket'}
                    variant="primary"
                    onPress={handleSubmitTicket}
                    loading={submittingTicket}
                    style={styles.modalSubmitBtn}
                  />
                </View>
              </View>
            </View>
          </KeyboardAvoidingView>
        </Modal>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  webWrapper: {
    flex: 1,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
    backgroundColor: theme.colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    backgroundColor: theme.colors.card,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  backButton: {
    padding: theme.spacing.xs,
    marginRight: theme.spacing.sm,
  },
  headerTitleContainer: {
    flex: 1,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerMark: {
    height: 28,
    width: 20,
    marginRight: 8,
  },
  headerTitle: {
    fontFamily: theme.fonts.headingSemiBold,
    fontSize: theme.fontSize.lg,
    color: theme.colors.primary,
  },
  headerSubtitle: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
  },
  headerTicketBtn: {
    padding: theme.spacing.xs,
  },
  safetyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.primaryMuted,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.primaryMutedBorder,
  },
  safetyBannerText: {
    flex: 1,
    fontSize: 11,
    fontWeight: '600',
    color: theme.colors.primary,
    lineHeight: 14,
  },
  tabContainer: {
    flexDirection: 'row',
    padding: theme.spacing.xs,
    backgroundColor: theme.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  tabButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: theme.spacing.sm,
    borderRadius: theme.radius.sm,
  },
  tabButtonActive: {
    backgroundColor: theme.colors.primary,
  },
  tabButtonText: {
    fontSize: theme.fontSize.xs,
    fontWeight: '700',
    color: theme.colors.textSecondary,
  },
  tabButtonTextActive: {
    color: '#FFFFFF',
  },
  chatContainer: {
    flex: 1,
  },
  faqSection: {
    paddingVertical: theme.spacing.xs,
    backgroundColor: theme.colors.card,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.cardBorder,
  },
  faqSectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.colors.textMuted,
    paddingHorizontal: theme.spacing.md,
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  faqChipsRow: {
    paddingHorizontal: theme.spacing.md,
    gap: 8,
  },
  faqChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: theme.radius.pill,
  },
  faqChipText: {
    fontSize: theme.fontSize.xs,
    fontWeight: '600',
    color: theme.colors.primary,
  },
  messagesList: {
    flex: 1,
  },
  messagesContainer: {
    padding: theme.spacing.md,
    paddingBottom: theme.spacing.lg,
  },
  messageRow: {
    flexDirection: 'row',
    marginBottom: theme.spacing.md,
    alignItems: 'flex-end',
  },
  messageRowUser: {
    justifyContent: 'flex-end',
  },
  messageRowAssistant: {
    justifyContent: 'flex-start',
  },
  assistantAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
    marginBottom: 4,
  },
  messageBubbleWrapper: {
    maxWidth: '82%',
  },
  messageBubble: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: theme.radius.md,
  },
  userBubble: {
    backgroundColor: theme.colors.primary,
    borderBottomRightRadius: 2,
    alignSelf: 'flex-end',
    ...theme.shadows.sm,
  },
  assistantBubble: {
    backgroundColor: '#FFFFFF',
    borderBottomLeftRadius: 2,
    borderWidth: 1,
    borderColor: theme.colors.cardBorder,
    alignSelf: 'flex-start',
    ...theme.shadows.sm,
  },
  messageText: {
    fontSize: theme.fontSize.sm,
    lineHeight: 20,
  },
  userMessageText: {
    color: '#FFFCEF',
    fontWeight: '500',
  },
  assistantMessageText: {
    color: theme.colors.textPrimary,
  },
  messageTimestamp: {
    fontSize: 10,
    marginTop: 4,
  },
  userTimestamp: {
    color: theme.colors.textMuted,
    textAlign: 'right',
  },
  assistantTimestamp: {
    color: theme.colors.textMuted,
    textAlign: 'left',
  },
  suggestHumanCard: {
    marginTop: 8,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.sm,
    padding: 10,
  },
  suggestHumanHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  suggestHumanTitle: {
    fontSize: theme.fontSize.xs,
    fontWeight: '700',
    color: theme.colors.primary,
  },
  suggestHumanDesc: {
    fontSize: 11,
    color: theme.colors.textSecondary,
    lineHeight: 15,
    marginBottom: 8,
  },
  talkToHumanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.primary,
    borderRadius: theme.radius.xs,
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  talkToHumanBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  typingBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
  },
  typingText: {
    fontSize: theme.fontSize.xs,
    fontStyle: 'italic',
    color: theme.colors.textMuted,
  },
  quickRepliesContainer: {
    paddingVertical: 6,
    backgroundColor: theme.colors.surface,
    borderTopWidth: 1,
    borderTopColor: theme.colors.cardBorder,
  },
  quickRepliesScroll: {
    paddingHorizontal: theme.spacing.md,
    gap: 8,
  },
  quickReplyChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: theme.radius.pill,
  },
  quickReplyText: {
    fontSize: 11,
    fontWeight: '600',
    color: theme.colors.primary,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    backgroundColor: theme.colors.card,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },
  textInput: {
    flex: 1,
    backgroundColor: theme.colors.inputBg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: theme.fontSize.sm,
    color: theme.colors.textPrimary,
    maxHeight: 100,
  },
  sendButton: {
    backgroundColor: theme.colors.primary,
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 8,
    ...theme.shadows.sm,
  },
  sendButtonDisabled: {
    opacity: 0.4,
  },
  ticketsScrollView: {
    flex: 1,
  },
  ticketsContentContainer: {
    padding: theme.spacing.md,
    paddingBottom: theme.spacing.xxl,
  },
  ticketsTopBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  ticketsSectionTitle: {
    fontFamily: theme.fonts.headingSemiBold,
    fontSize: theme.fontSize.md,
    color: theme.colors.primary,
  },
  newTicketHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  newTicketHeaderBtnText: {
    fontSize: theme.fontSize.xs,
    fontWeight: '700',
    color: theme.colors.primary,
  },
  loadingWrapper: {
    paddingVertical: theme.spacing.xxl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: theme.spacing.sm,
    fontSize: theme.fontSize.sm,
    color: theme.colors.textMuted,
  },
  ticketCard: {
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  ticketCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: theme.spacing.sm,
  },
  ticketTitleWrapper: {
    flex: 1,
    marginRight: 8,
  },
  ticketSubject: {
    fontFamily: theme.fonts.headingSemiBold,
    fontSize: theme.fontSize.md,
    color: theme.colors.textPrimary,
  },
  ticketDate: {
    fontSize: 11,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
  ticketMessageContainer: {
    backgroundColor: theme.colors.surface,
    padding: 10,
    borderRadius: theme.radius.sm,
    marginBottom: theme.spacing.sm,
  },
  ticketMessageLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: theme.colors.textMuted,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  ticketMessageText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textSecondary,
    lineHeight: 18,
  },
  adminReplyBox: {
    backgroundColor: '#FAF1F4',
    borderLeftWidth: 3,
    borderLeftColor: theme.colors.primary,
    borderRadius: theme.radius.xs,
    padding: 10,
  },
  adminReplyHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  adminReplyTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: theme.colors.primary,
    flex: 1,
  },
  adminReplyDate: {
    fontSize: 10,
    color: theme.colors.textMuted,
  },
  adminReplyText: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textPrimary,
    lineHeight: 18,
  },
  pendingReplyBox: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 4,
  },
  pendingReplyText: {
    fontSize: 11,
    color: theme.colors.warning,
    fontWeight: '600',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: theme.radius.lg,
    borderTopRightRadius: theme.radius.lg,
    padding: theme.spacing.lg,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.cardBorder,
    paddingBottom: theme.spacing.sm,
  },
  modalTitle: {
    fontFamily: theme.fonts.headingSemiBold,
    fontSize: theme.fontSize.lg,
    color: theme.colors.primary,
  },
  modalSubtitle: {
    fontSize: theme.fontSize.xs,
    color: theme.colors.textMuted,
    marginTop: 2,
  },
  modalForm: {
    gap: theme.spacing.sm,
  },
  formLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  formLabel: {
    fontSize: theme.fontSize.xs,
    fontWeight: '700',
    color: theme.colors.textPrimary,
  },
  charCount: {
    fontSize: 10,
    color: theme.colors.textMuted,
  },
  modalInput: {
    backgroundColor: theme.colors.inputBg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: theme.fontSize.sm,
    color: theme.colors.textPrimary,
  },
  modalTextarea: {
    backgroundColor: theme.colors.inputBg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: theme.fontSize.sm,
    color: theme.colors.textPrimary,
    minHeight: 110,
    textAlignVertical: 'top',
  },
  modalButtonsRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: theme.spacing.sm,
  },
  modalCancelBtn: {
    flex: 1,
  },
  modalSubmitBtn: {
    flex: 1.5,
  },
});
